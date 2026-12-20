package handler

import (
	"encoding/json"
	"net/http"
	"time"

	"cartown-backend/shared"
)

func RaceHandler(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")
	if r.Method != http.MethodPost {
		w.WriteHeader(http.StatusMethodNotAllowed)
		json.NewEncoder(w).Encode(map[string]any{"error": "Method not allowed"})
		return
	}

	start := time.Now()
	db, err := shared.GetDB()
	if err != nil {
		w.WriteHeader(http.StatusInternalServerError)
		json.NewEncoder(w).Encode(map[string]any{
			"error": "Database not connected: " + err.Error(),
		})
		return
	}

	tx, err := db.Begin()
	if err != nil {
		w.WriteHeader(http.StatusInternalServerError)
		json.NewEncoder(w).Encode(map[string]any{"error": "Failed to start transaction: " + err.Error()})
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
		w.WriteHeader(http.StatusInternalServerError)
		json.NewEncoder(w).Encode(map[string]any{"error": "Failed to read garage state: " + err.Error()})
		return
	}

	if fuel < 20 {
		_, _ = tx.Exec(`
			INSERT INTO claim_audit_logs (user_id, fuel_claimed, fuel_after, status, message)
			VALUES ('player_1', 0, $1, '409_BLOCKED', 'BLOCKED: Not enough fuel to start drag race.')
		`, fuel)
		_ = tx.Commit()

		w.WriteHeader(http.StatusConflict)
		json.NewEncoder(w).Encode(map[string]any{
			"message": "Not enough fuel! Need at least 20 Fuel to race.",
			"fuel":    fuel,
			"took_ms": time.Since(start).Milliseconds(),
		})
		return
	}

	newFuel := fuel - 20
	_, err = tx.Exec(`
		UPDATE garage_state
		SET fuel = $1, updated_at = NOW()
		WHERE user_id = 'player_1'
	`, newFuel)
	if err != nil {
		w.WriteHeader(http.StatusInternalServerError)
		json.NewEncoder(w).Encode(map[string]any{"error": "Failed to deduct fuel: " + err.Error()})
		return
	}

	_, _ = tx.Exec(`
		INSERT INTO claim_audit_logs (user_id, fuel_claimed, fuel_after, status, message)
		VALUES ('player_1', -20, $1, '200_RACE_START', 'Drag Race started! -20 Fuel deducted.')
	`, newFuel)

	if err := tx.Commit(); err != nil {
		w.WriteHeader(http.StatusInternalServerError)
		json.NewEncoder(w).Encode(map[string]any{"error": "Failed to commit transaction: " + err.Error()})
		return
	}

	w.WriteHeader(http.StatusOK)
	json.NewEncoder(w).Encode(map[string]any{
		"message": "Race started! -20 Fuel deducted. Win to earn +$100!",
		"fuel":    newFuel,
		"cash":    cash,
		"took_ms": time.Since(start).Milliseconds(),
	})
}