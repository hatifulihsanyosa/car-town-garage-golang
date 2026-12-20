package handler

import (
	"net/http"
	"time"

	"cartown-backend/shared"
)

func RaceHandler(w http.ResponseWriter, r *http.Request) {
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

	tx, err := conn.Begin()
	if err != nil {
		shared.WriteJSON(w, http.StatusInternalServerError, map[string]any{"error": err.Error()})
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
		shared.WriteJSON(w, http.StatusInternalServerError, map[string]any{"error": err.Error()})
		return
	}

	if fuel < shared.RaceFuelCost {
		shared.WriteJSON(w, http.StatusConflict, map[string]any{
			"status":  "blocked",
			"message": "Not enough fuel! Need at least 20 Fuel to race.",
			"fuel":    fuel,
			"cash":    cash,
			"took_ms": time.Since(start).Milliseconds(),
		})
		return
	}

	newFuel := fuel - shared.RaceFuelCost
	newCash := cash + shared.RaceCashBonus

	_, err = tx.Exec(`
		UPDATE garage_state
		SET fuel = $1, cash = $2, updated_at = NOW()
		WHERE user_id = 'player_1'
	`, newFuel, newCash)
	if err != nil {
		shared.WriteJSON(w, http.StatusInternalServerError, map[string]any{"error": err.Error()})
		return
	}

	_, _ = tx.Exec(`
		INSERT INTO claim_audit_logs (user_id, fuel_claimed, fuel_after, status, message)
		VALUES ('player_1', -20, $1, '200_RACE', 'Race finished! -20 Fuel, +$100 Cash earned.')
	`, newFuel)

	if err := tx.Commit(); err != nil {
		shared.WriteJSON(w, http.StatusInternalServerError, map[string]any{"error": err.Error()})
		return
	}

	shared.WriteJSON(w, http.StatusOK, map[string]any{
		"status":      "raced",
		"fuel_used":   shared.RaceFuelCost,
		"cash_earned": shared.RaceCashBonus,
		"fuel":        newFuel,
		"cash":        newCash,
		"message":     "Race finished! -20 Fuel, +$100 Cash earned.",
		"took_ms":     time.Since(start).Milliseconds(),
	})
}