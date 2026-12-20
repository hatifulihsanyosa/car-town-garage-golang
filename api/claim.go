package handler

import (
	"math"
	"net/http"
	"time"
)

func ClaimHandler(w http.ResponseWriter, r *http.Request) {
	if r.Method == http.MethodOptions {
		setCORS(w)
		w.WriteHeader(http.StatusOK)
		return
	}
	if r.Method != http.MethodPost {
		writeJSON(w, http.StatusMethodNotAllowed, map[string]any{"error": "Gunakan metode POST"})
		return
	}

	start := time.Now()
	conn, err := getDB()
	if err != nil || conn == nil {
		writeJSON(w, http.StatusInternalServerError, map[string]any{
			"error": "Database belum terhubung.",
		})
		return
	}

	tx, err := conn.Begin()
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]any{"error": err.Error()})
		return
	}
	defer tx.Rollback()

	var fuel, coins, cash, level int
	var garageName string
	var lastClaimTime time.Time

	// Row-Level Locking mencegah race condition saat burst request bersamaan
	err = tx.QueryRow(`
		SELECT garage_name, level, cash, coins, fuel, last_claim_time
		FROM garage_state
		WHERE user_id = 'player_1'
		FOR UPDATE
	`).Scan(&garageName, &level, &cash, &coins, &fuel, &lastClaimTime)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]any{"error": err.Error()})
		return
	}

	now := time.Now().UTC()
	elapsed := now.Sub(lastClaimTime.UTC()).Seconds()
	if elapsed < 0 {
		elapsed = 0
	}

	intervals := int(math.Floor(elapsed / float64(fuelIntervalSeconds)))
	fuelToAdd := intervals * fuelPerInterval
	if fuel+fuelToAdd > maxFuel {
		fuelToAdd = maxFuel - fuel
	}

	if fuelToAdd <= 0 {
		_, _ = tx.Exec(`
			INSERT INTO claim_audit_logs (user_id, fuel_claimed, fuel_after, status, message)
			VALUES ('player_1', 0, $1, '409_BLOCKED', 'BLOCKED: Race Condition / Duplicate Claim Prevented!')
		`, fuel)
		_ = tx.Commit()

		writeJSON(w, http.StatusConflict, map[string]any{
			"status":  "blocked",
			"message": "BLOCKED: Race Condition / Duplicate Claim Prevented!",
			"fuel":    fuel,
			"took_ms": time.Since(start).Milliseconds(),
		})
		return
	}

	newFuel := fuel + fuelToAdd
	_, err = tx.Exec(`
		UPDATE garage_state
		SET fuel = $1, last_claim_time = $2, updated_at = $2
		WHERE user_id = 'player_1'
	`, newFuel, now)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]any{"error": err.Error()})
		return
	}

	_, _ = tx.Exec(`
		INSERT INTO claim_audit_logs (user_id, fuel_claimed, fuel_after, status, message)
		VALUES ('player_1', $1, $2, '200_OK', 'Fuel Claimed, Last Claim Time Updated!')
	`, fuelToAdd, newFuel)

	if err := tx.Commit(); err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]any{"error": err.Error()})
		return
	}

	writeJSON(w, http.StatusOK, map[string]any{
		"status":          "claimed",
		"fuel_claimed":    fuelToAdd,
		"fuel":            newFuel,
		"max_fuel":        maxFuel,
		"last_claim_time": now.Format(time.RFC3339Nano),
		"message":         "Last Claim Time Updated!",
		"took_ms":         time.Since(start).Milliseconds(),
	})
}