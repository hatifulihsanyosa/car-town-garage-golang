package handler

import (
	"net/http"
	"time"

	"cartown-backend/shared"
)

func DevResetHandler(w http.ResponseWriter, r *http.Request) {
	if r.Method == http.MethodOptions {
		shared.SetCORS(w)
		w.WriteHeader(http.StatusOK)
		return
	}
	if r.Method != http.MethodPost {
		shared.WriteJSON(w, http.StatusMethodNotAllowed, map[string]any{"error": "Use POST method"})
		return
	}

	start := time.Now()
	conn, err := shared.GetDB()
	if err != nil || conn == nil {
		shared.WriteJSON(w, http.StatusInternalServerError, map[string]any{"error": "Database not connected."})
		return
	}

	resetTime := time.Now().UTC().Add(-60 * time.Second)
	_, err = conn.Exec(`
		UPDATE garage_state
		SET fuel = 0, coins = 500, cash = 1200, last_claim_time = $1, last_reward_time = $1, updated_at = NOW()
		WHERE user_id = 'player_1'
	`, resetTime)
	if err != nil {
		shared.WriteJSON(w, http.StatusInternalServerError, map[string]any{"error": err.Error()})
		return
	}

	shared.WriteJSON(w, http.StatusOK, map[string]any{
		"status":           "reset",
		"fuel":             0,
		"coins":            500,
		"pending_fuel":     20,
		"reward_ready":     true,
		"reward_countdown": 0,
		"last_claim_time":  resetTime.Format(time.RFC3339Nano),
		"message":          "Garage reset to Fuel 0, Coins 500 (+20 Fuel & Treasure Box ready!)",
		"took_ms":          time.Since(start).Milliseconds(),
	})
}