package shared

import (
	"database/sql"
	"encoding/json"
	"net/http"
	"os"
	"sync"

	_ "github.com/lib/pq"
)

const (
	FuelIntervalSeconds   = 30
	FuelPerInterval       = 10
	MaxFuel               = 100
	RewardCooldownSeconds = 60
	RewardCoinsAmount     = 50
	RaceFuelCost          = 20
	RaceCashBonus         = 100
)

var (
	db     *sql.DB
	dbOnce sync.Once
	dbErr  error
)

func GetDB() (*sql.DB, error) {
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

func SetCORS(w http.ResponseWriter) {
	w.Header().Set("Access-Control-Allow-Origin", "*")
	w.Header().Set("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
	w.Header().Set("Access-Control-Allow-Headers", "Content-Type")
	w.Header().Set("Content-Type", "application/json")
}

func WriteJSON(w http.ResponseWriter, status int, payload any) {
	SetCORS(w)
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(payload)
}