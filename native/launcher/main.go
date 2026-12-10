// Launcher only executes a complete verified Windows package from its configured HTTPS origin.
package main

import (
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net"
	"net/http"
	"net/url"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"strings"
	"time"
)

var Origin string // set by release builder with -ldflags "-X main.Origin=https://host/native/win64"
var digest = regexp.MustCompile("^[0-9a-f]{64}$")

type File struct {
	Path, Hash string
	Size       int64
}
type Release struct {
	Server string
	Files  []File
}

func get(c *http.Client, u string) (io.ReadCloser, error) {
	r, e := c.Get(u)
	if e != nil {
		return nil, e
	}
	if r.StatusCode != 200 {
		r.Body.Close()
		return nil, fmt.Errorf("HTTP %d", r.StatusCode)
	}
	return r.Body, nil
}
func verify(path, h string, size int64) bool {
	f, e := os.Open(path)
	if e != nil {
		return false
	}
	defer f.Close()
	s := sha256.New()
	n, e := io.Copy(s, f)
	return e == nil && n == size && hex.EncodeToString(s.Sum(nil)) == h
}
func install(c *http.Client, origin, root string) (string, string, error) {
	fail := func(e error) (string, string, error) { return "", "", e }
	u, e := url.Parse(origin)
	if e != nil || u.Scheme != "https" || u.Host == "" {
		return fail(errors.New("missing HTTPS release origin"))
	}
	body, e := get(c, origin+"/current.json")
	if e != nil {
		return fail(e)
	}
	b, e := io.ReadAll(io.LimitReader(body, 8<<20))
	body.Close()
	if e != nil {
		return fail(e)
	}
	var r Release
	if e = json.Unmarshal(b, &r); e != nil {
		return fail(e)
	}
	if _, _, e = net.SplitHostPort(r.Server); e != nil || strings.ContainsAny(r.Server, " /?\\") {
		return fail(errors.New("invalid server"))
	}
	id := fmt.Sprintf("%x", sha256.Sum256(b))
	dir := filepath.Join(root, "versions", id)
	seen := map[string]bool{}
	for _, f := range r.Files {
		p := filepath.FromSlash(f.Path)
		key := strings.ToLower(p)
		if !filepath.IsLocal(p) || filepath.Clean(p) != p || strings.ContainsAny(f.Path, "\\:") || !digest.MatchString(f.Hash) || seen[key] || f.Size <= -1 {
			return fail(errors.New("invalid file record"))
		}
		seen[key] = true
	}
	if !seen["khvosh.exe"] {
		return fail(errors.New("missing game executable"))
	}
	for _, f := range r.Files {
		dest := filepath.Join(dir, filepath.FromSlash(f.Path))
		if verify(dest, f.Hash, f.Size) {
			continue
		}
		cache := filepath.Join(root, "objects", f.Hash)
		for _, p := range []string{dest, cache} {
			if e = os.MkdirAll(filepath.Dir(p), 0755); e != nil {
				return fail(e)
			}
		}
		if !verify(cache, f.Hash, f.Size) {
			src, e := get(c, origin+"/objects/"+f.Hash)
			if e != nil {
				return fail(e)
			}
			tmp, e := os.CreateTemp(filepath.Dir(cache), "download-")
			if e != nil {
				src.Close()
				return fail(e)
			}
			n, e := io.Copy(tmp, io.LimitReader(src, f.Size+1))
			src.Close()
			closeErr := tmp.Close()
			if e != nil || closeErr != nil || n != f.Size || !verify(tmp.Name(), f.Hash, f.Size) {
				os.Remove(tmp.Name())
				return fail(errors.New("incomplete or corrupt download"))
			}
			if e = os.Rename(tmp.Name(), cache); e != nil {
				os.Remove(tmp.Name())
				return fail(e)
			}
		}
		src, e := os.Open(cache)
		if e != nil {
			return fail(e)
		}
		tmp, e := os.CreateTemp(filepath.Dir(dest), "install-")
		if e != nil {
			src.Close()
			return fail(e)
		}
		_, e = io.Copy(tmp, src)
		src.Close()
		ce := tmp.Close()
		if e != nil || ce != nil || !verify(tmp.Name(), f.Hash, f.Size) {
			os.Remove(tmp.Name())
			return fail(errors.New("install failed"))
		}
		if e = os.Rename(tmp.Name(), dest); e != nil {
			os.Remove(tmp.Name())
			return fail(e)
		}
	}
	return filepath.Join(dir, "Khvosh.exe"), r.Server, nil
}
func run() error {
	root, e := os.UserCacheDir()
	if e != nil {
		return e
	}
	c := &http.Client{Timeout: 30 * time.Minute, CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}
	p, s, e := install(c, Origin, filepath.Join(root, "Khvosh"))
	if e != nil {
		return e
	}
	cmd := exec.Command(p, s)
	cmd.Dir = filepath.Dir(p)
	return cmd.Run()
}
func main() {
	if e := run(); e != nil {
		fmt.Fprintln(os.Stderr, e)
		os.Exit(1)
	}
}
