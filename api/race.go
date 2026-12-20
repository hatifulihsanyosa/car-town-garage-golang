package handler

import (
	"net/http"
	"time"
)

const (
	raceFuelCost  = 20
	raceCashBonus = 100
)

func RaceHandler(w http.ResponseWriter, r *http.Request) {
	if r.Method == http.MethodOptions {
		setCORS(w)
		w.WriteHeader(http.StatusOK)
		return
	}
	if r.Method != http.MethodPost {
		writeJSON(w, http.StatusMethodNotAllowed, map[string]any{"error": "Use POST method"})
		return
	}

	start := time.Now()
	conn, err := getDB()
	if err != nil || conn == nil {
		writeJSON(w, http.StatusInternalServerError, map[string]any{"error": "Database not connected."})
		return
	}

	tx, err := conn.Begin()
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]any{"error": err.Error()})
		return
	}
	defer tx.Rollback()

	var fuel, cash int
	err = tx.QueryRow(`
		SELECT fuel, cash
		FROM garage_state
		WHERE user_id = 'player_1'
		FOR UPDATE
	`).Scan(&fuel, &cash)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]any{"error": err.Error()})
		return
	}

	if fuel < raceFuelCost {
		writeJSON(w, http.StatusConflict, map[string]any{
			"status":  "blocked",
			"message": "Not enough fuel! Need at least 20 Fuel to race.",
			"fuel":    fuel,
			"cash":    cash,
			"took_ms": time.Since(start).Milliseconds(),
		})
		return
	}

	newFuel := fuel - raceFuelCost
	newCash := cash + raceCashBonus

	_, err = tx.Exec(`
		UPDATE garage_state
		SET fuel = $1, cash = $2, updated_at = NOW()
		WHERE user_id = 'player_1'
	`, newFuel, newCash)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]any{"error": err.Error()})
		return
	}

	_, _ = tx.Exec(`
		INSERT INTO claim_audit_logs (user_id, fuel_claimed, fuel_after, status, message)
		VALUES ('player_1', -20, $1, '200_RACE', 'Race finished! -20 Fuel, +$100 Cash earned.')
	`, newFuel)

	if err := tx.Commit(); err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]any{"error": err.Error()})
		return
	}

	writeJSON(w, http.StatusOK, map[string]any{
		"status":      "raced",
		"fuel_used":   raceFuelCost,
		"cash_earned": raceCashBonus,
		"fuel":        newFuel,
		"cash":        newCash,
		"message":     "Race finished! -20 Fuel, +$100 Cash earned.",
		"took_ms":     time.Since(start).Milliseconds(),
	})
}