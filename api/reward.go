package handler

import (
	"net/http"
	"time"

	"cartown-backend/shared"
)

func RewardHandler(w http.ResponseWriter, r *http.Request) {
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

	var coins int
	var lastRewardTime time.Time

	err = tx.QueryRow(`
		SELECT coins, last_reward_time
		FROM garage_state
		WHERE user_id = 'player_1'
		FOR UPDATE
	`).Scan(&coins, &lastRewardTime)
	if err != nil {
		shared.WriteJSON(w, http.StatusInternalServerError, map[string]any{"error": err.Error()})
		return
	}

	now := time.Now().UTC()
	elapsed := now.Sub(lastRewardTime.UTC()).Seconds()
	if elapsed < float64(shared.RewardCooldownSeconds) {
		remaining := int(float64(shared.RewardCooldownSeconds) - elapsed)
		if remaining < 1 {
			remaining = 1
		}
		shared.WriteJSON(w, http.StatusConflict, map[string]any{
			"status":  "blocked",
			"message": "BLOCKED: Treasure Box cooldown active / Duplicate claim prevented!",
			"next_in": remaining,
			"took_ms": time.Since(start).Milliseconds(),
		})
		return
	}

	newCoins := coins + shared.RewardCoinsAmount
	_, err = tx.Exec(`
		UPDATE garage_state
		SET coins = $1, last_reward_time = $2, updated_at = $2
		WHERE user_id = 'player_1'
	`, newCoins, now)
	if err != nil {
		shared.WriteJSON(w, http.StatusInternalServerError, map[string]any{"error": err.Error()})
		return
	}

	_, _ = tx.Exec(`
		INSERT INTO claim_audit_logs (user_id, fuel_claimed, fuel_after, status, message)
		VALUES ('player_1', 0, $1, '200_REWARD', 'Treasure Box +50 Coins claimed!')
	`, newCoins)

	if err := tx.Commit(); err != nil {
		shared.WriteJSON(w, http.StatusInternalServerError, map[string]any{"error": err.Error()})
		return
	}

	shared.WriteJSON(w, http.StatusOK, map[string]any{
		"status":           "claimed",
		"coins_claimed":    shared.RewardCoinsAmount,
		"coins":            newCoins,
		"reward_ready":     false,
		"reward_countdown": shared.RewardCooldownSeconds,
		"message":          "Treasure Box opened! Last Reward Time updated.",
		"took_ms":          time.Since(start).Milliseconds(),
	})
}