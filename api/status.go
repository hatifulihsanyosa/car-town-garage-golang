package handler

import (
	"math"
	"net/http"
	"time"

	"cartown-backend/shared"
)

func StatusHandler(w http.ResponseWriter, r *http.Request) {
	if r.Method == http.MethodOptions {
		shared.SetCORS(w)
		w.WriteHeader(http.StatusOK)
		return
	}

	conn, err := shared.GetDB()
	if err != nil || conn == nil {
		shared.WriteJSON(w, http.StatusInternalServerError, map[string]any{
			"error": "Database not connected. Set DATABASE_URL in Vercel Environment Variables.",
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
		shared.WriteJSON(w, http.StatusInternalServerError, map[string]any{
			"error": "Failed to read garage state: " + err.Error(),
		})
		return
	}

	now := time.Now().UTC()
	elapsed := now.Sub(lastClaimTime.UTC()).Seconds()
	if elapsed < 0 {
		elapsed = 0
	}

	intervals := int(math.Floor(elapsed / float64(shared.FuelIntervalSeconds)))
	pendingFuel := intervals * shared.FuelPerInterval
	if fuel+pendingFuel > shared.MaxFuel {
		pendingFuel = shared.MaxFuel - fuel
		if pendingFuel < 0 {
			pendingFuel = 0
		}
	}

	rem := int(elapsed) % shared.FuelIntervalSeconds
	nextIn := shared.FuelIntervalSeconds - rem
	if fuel+pendingFuel >= shared.MaxFuel {
		nextIn = 0
	}

	rewardElapsed := now.Sub(lastRewardTime.UTC()).Seconds()
	if rewardElapsed < 0 {
		rewardElapsed = 0
	}
	rewardReady := rewardElapsed >= float64(shared.RewardCooldownSeconds)
	rewardCountdown := 0
	if !rewardReady {
		rewardCountdown = int(math.Ceil(float64(shared.RewardCooldownSeconds) - rewardElapsed))
	}

	shared.WriteJSON(w, http.StatusOK, map[string]any{
		"garage_name":      garageName,
		"level":            level,
		"cash":             cash,
		"coins":            coins,
		"fuel":             fuel,
		"max_fuel":         shared.MaxFuel,
		"pending_fuel":     pendingFuel,
		"next_fuel_in":     nextIn,
		"reward_ready":     rewardReady,
		"reward_countdown": rewardCountdown,
		"last_claim_time":  lastClaimTime.UTC().Format(time.RFC3339Nano),
		"server_time":      now.Format(time.RFC3339Nano),
	})
}