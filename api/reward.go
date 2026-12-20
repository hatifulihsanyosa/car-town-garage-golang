package handler

import (
	"net/http"
	"time"
)

const (
	rewardCooldownSeconds = 60
	rewardCoinsAmount     = 50
)

func RewardHandler(w http.ResponseWriter, r *http.Request) {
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
		writeJSON(w, http.StatusInternalServerError, map[string]any{"error": "Database belum terhubung."})
		return
	}

	tx, err := conn.Begin()
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]any{"error": err.Error()})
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
		writeJSON(w, http.StatusInternalServerError, map[string]any{"error": err.Error()})
		return
	}

	now := time.Now().UTC()
	elapsed := now.Sub(lastRewardTime.UTC()).Seconds()
	if elapsed < float64(rewardCooldownSeconds) {
		remaining := int(float64(rewardCooldownSeconds) - elapsed)
		if remaining < 1 {
			remaining = 1
		}
		writeJSON(w, http.StatusConflict, map[string]any{
			"status":  "blocked",
			"message": "BLOCKED: Treasure Box cooldown active / Duplicate claim prevented!",
			"next_in": remaining,
			"took_ms": time.Since(start).Milliseconds(),
		})
		return
	}

	newCoins := coins + rewardCoinsAmount
	_, err = tx.Exec(`
		UPDATE garage_state
		SET coins = $1, last_reward_time = $2, updated_at = $2
		WHERE user_id = 'player_1'
	`, newCoins, now)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]any{"error": err.Error()})
		return
	}

	_, _ = tx.Exec(`
		INSERT INTO claim_audit_logs (user_id, fuel_claimed, fuel_after, status, message)
		VALUES ('player_1', 0, $1, '200_REWARD', 'Treasure Box +50 Coins claimed!')
	`, newCoins)

	if err := tx.Commit(); err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]any{"error": err.Error()})
		return
	}

	writeJSON(w, http.StatusOK, map[string]any{
		"status":           "claimed",
		"coins_claimed":    rewardCoinsAmount,
		"coins":            newCoins,
		"reward_ready":     false,
		"reward_countdown": rewardCooldownSeconds,
		"message":          "Treasure Box opened! Last Reward Time updated.",
		"took_ms":          time.Since(start).Milliseconds(),
	})
}