package handler

import (
	"encoding/json"
	"net/http"
	"time"

	"car-town-garage-golang/shared"
)

type raceFinishReq struct {
	Won bool `json:"won"`
}

func RaceFinishHandler(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")
	if r.Method != http.MethodPost {
		w.WriteHeader(http.StatusMethodNotAllowed)
		json.NewEncoder(w).Encode(map[string]any{"error": "Method not allowed"})
		return
	}

	var req raceFinishReq
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		w.WriteHeader(http.StatusBadRequest)
		json.NewEncoder(w).Encode(map[string]any{"error": "Invalid request body"})
		return
	}

	start := time.Now()
	db, err := shared.GetDB()
	if err != nil {
		w.WriteHeader(http.StatusInternalServerError)
		json.NewEncoder(w).Encode(map[string]any{"error": "Database not connected."})
		return
	}

	tx, err := db.Begin()
	if err != nil {
		w.WriteHeader(http.StatusInternalServerError)
		json.NewEncoder(w).Encode(map[string]any{"error": "Failed to start transaction"})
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
		json.NewEncoder(w).Encode(map[string]any{"error": "Failed to read garage state"})
		return
	}

	reward := 0
	status := "200_RACE_LOSE"
	msg := "Defeated by Mitsubishi Xpander! No prize awarded."

	if req.Won {
		reward = 100
		cash += reward
		status = "200_RACE_WIN"
		msg = "Victory vs Xpander! +$100 Cash awarded."
		_, err = tx.Exec(`
			UPDATE garage_state
			SET cash = $1, updated_at = NOW()
			WHERE user_id = 'player_1'
		`, cash)
		if err != nil {
			w.WriteHeader(http.StatusInternalServerError)
			json.NewEncoder(w).Encode(map[string]any{"error": "Failed to update cash"})
			return
		}
	}

	_, _ = tx.Exec(`
		INSERT INTO claim_audit_logs (user_id, fuel_claimed, fuel_after, status, message)
		VALUES ('player_1', 0, $1, $2, $3)
	`, fuel, status, msg)

	if err := tx.Commit(); err != nil {
		w.WriteHeader(http.StatusInternalServerError)
		json.NewEncoder(w).Encode(map[string]any{"error": "Failed to commit transaction"})
		return
	}

	w.WriteHeader(http.StatusOK)
	json.NewEncoder(w).Encode(map[string]any{
		"won":     req.Won,
		"reward":  reward,
		"cash":    cash,
		"fuel":    fuel,
		"message": msg,
		"took_ms": time.Since(start).Milliseconds(),
	})
}