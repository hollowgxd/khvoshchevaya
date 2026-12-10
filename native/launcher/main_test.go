package main

import (
	"crypto/sha256"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"os"
	"testing"
)

func TestUpdate(t *testing.T) {
	b := []byte("client")
	h := fmt.Sprintf("%x", sha256.Sum256(b))
	hits := 0
	r := Release{"example.org:7777", []File{{"Khvosh.exe", h, 6}}}
	srv := httptest.NewTLSServer(http.HandlerFunc(func(w http.ResponseWriter, q *http.Request) {
		if q.URL.Path == "/current.json" {
			json.NewEncoder(w).Encode(r)
			return
		}
		hits++
		w.Write(b)
	}))
	defer srv.Close()
	root := t.TempDir()
	for i := 0; i < 2; i++ {
		p, _, e := install(srv.Client(), srv.URL, root)
		if e != nil {
			t.Fatal(e)
		}
		os.Remove(p)
	}
	if hits != 1 {
		t.Fatal(hits)
	}
	r.Files[0].Hash = fmt.Sprintf("%064d", 0)
	if _, _, e := install(srv.Client(), srv.URL, root); e == nil {
		t.Fatal("corrupt payload accepted")
	}
	r.Files = append(r.Files, File{"../outside", h, 6})
	if _, _, e := install(srv.Client(), srv.URL, root); e == nil {
		t.Fatal("unsafe path accepted")
	}
}
