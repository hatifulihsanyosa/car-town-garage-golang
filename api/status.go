package handler

import (
	"math"
	"net/http"
	"time"
)

const (
	fuelIntervalSeconds = 30
	fuelPerInterval     = 10
	maxFuel             = 100
)

func StatusHandler(w http.ResponseWriter, r *http.Request) {
	if r.Method == http.MethodOptions {
		setCORS(w)
		w.WriteHeader(http.StatusOK)
		return
	}

	conn, err := getDB()
	if err != nil || conn == nil {
		writeJSON(w, http.StatusInternalServerError, map[string]any{
			"error": "Database belum terhubung. Pastikan DATABASE_URL sudah diset di Environment Variables.",
		})
		return
	}

	var garageName string
	var level, cash, coins, fuel int
	var lastClaimTime, lastRewardTime time.Time

	err = conn.QueryRow(`
		SELECT garage_name, level, cash, coins, fuel, last_claim_time, last_reward_time
		FROM garage_state
		WHERE user_id = 'player_1'
	`).Scan(&garageName, &level, &cash, &coins, &fuel, &lastClaimTime, &lastRewardTime)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]any{
			"error": "Gagal membaca state garasi: " + err.Error(),
		})
		return
	}

	now := time.Now().UTC()
	elapsed := now.Sub(lastClaimTime.UTC()).Seconds()
	if elapsed < 0 {
		elapsed = 0
	}

	intervals := int(math.Floor(elapsed / float64(fuelIntervalSeconds)))
	pendingFuel := intervals * fuelPerInterval
	if fuel+pendingFuel > maxFuel {
		pendingFuel = maxFuel - fuel
		if pendingFuel < 0 {
			pendingFuel = 0
		}
	}

	rem := int(elapsed) % fuelIntervalSeconds
	nextIn := fuelIntervalSeconds - rem
	if fuel+pendingFuel >= maxFuel {
		nextIn = 0
	}

	rewardElapsed := now.Sub(lastRewardTime.UTC()).Seconds()
	if rewardElapsed < 0 {
		rewardElapsed = 0
	}
	rewardReady := rewardElapsed >= float64(rewardCooldownSeconds)
	rewardCountdown := 0
	if !rewardReady {
		rewardCountdown = int(math.Ceil(float64(rewardCooldownSeconds) - rewardElapsed))
	}

	writeJSON(w, http.StatusOK, map[string]any{
		"garage_name":      garageName,
		"level":            level,
		"cash":             cash,
		"coins":            coins,
		"fuel":             fuel,
		"max_fuel":         maxFuel,
		"pending_fuel":     pendingFuel,
		"next_fuel_in":     nextIn,
		"reward_ready":     rewardReady,
		"reward_countdown": rewardCountdown,
		"last_claim_time":  lastClaimTime.UTC().Format(time.RFC3339Nano),
		"server_time":      now.Format(time.RFC3339Nano),
	})
}