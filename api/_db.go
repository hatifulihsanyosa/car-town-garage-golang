package handler

import (
	"database/sql"
	"encoding/json"
	"net/http"
	"os"
	"sync"

	_ "github.com/lib/pq"
)

var (
	db     *sql.DB
	dbOnce sync.Once
	dbErr  error
)

func getDB() (*sql.DB, error) {
	dbOnce.Do(func() {
		dsn := os.Getenv("DATABASE_URL")
		if dsn == "" {
			return
		}
		db, dbErr = sql.Open("postgres", dsn)
		if dbErr != nil {
			return
		}
		db.SetMaxOpenConns(10)
		db.SetMaxIdleConns(5)
		dbErr = db.Ping()
	})
	return db, dbErr
}

func setCORS(w http.ResponseWriter) {
	w.Header().Set("Access-Control-Allow-Origin", "*")
	w.Header().Set("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
	w.Header().Set("Access-Control-Allow-Headers", "Content-Type")
	w.Header().Set("Content-Type", "application/json")
}

func writeJSON(w http.ResponseWriter, status int, payload any) {
	setCORS(w)
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(payload)
}