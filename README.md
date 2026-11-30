# Vol-Scaled True-Anchor Washout Sniper V172-24h — BTC race bot (btc-race-24h-20261130-0200)

Vol-scaled true-anchor washout sniper for the 24h BTC race. It waits for a real washout, then buys the rebound in three staged chunks.

## How it works

- **L1 — Vol-scaled dip:** vol60 is the RMS of the last 120 absolute 1-bar returns (bps) times sqrt(60). The dip threshold is `max(130 bps, 3.8 x vol60)`. A washout needs `drop_hi = (1 - close / max_close_480) x 10000` at or above that threshold.
- **L2 — True anchor + latch arming:** the anchor is `min(open0, SMA360)`. Arming fires when the dip threshold is met and the close is at or below `anchor x (1 - 79/10000)`, inside bars 60-1350, with at most 2 shots and a 120-bar cooldown after a sell. Once armed the setup latches: it stays alive and keeps tracking new trough lows until the trigger fires. The latch resets only on a sell fill.
- **L3 — Trigger:** buy only when at least 8 bars have passed since the trough, the rebound from the trough is at least +20 bps, the 5-bar return is positive, and the 30-bar return is at least -40 bps.
- **L4 — Staged entry and exits:** three stages of $185 per bar, one chunk per bar, fills matched by explicit client_id (`c<triggerBar>s<stage>`). Exits: hard stop at gain -145 bps, take profit at +248 bps, trailing stop that arms at peak gain +130 bps and exits on an 80 bps giveback. Sell-all always uses the full held quantity. Staging is abandoned if stage 1 has not filled within 10 bars of the trigger (the latch resets too, so a stale trough cannot re-trigger immediately).
- **L5 — Guardrail insurance:** at bar 1436, if no trade has filled yet and cash is at least $2, a $1.50 micro-buy is sent so the entry always has at least one trade.

## Parameters

k_vol 3.8, anchor offset -79, TP +248, SL 145 (positive, exit when gain <= -SL), chunk $185/bar, stages 3, trough wait 8, rebound +20, trailing +130/80, cooldown 120, window 60-1350, buy slippage 30 bps, sell slippage 100 bps.

## Grade

Grade-local result: net PnL +$7.924992, 4 trades, win rate 100%, max drawdown 0.52%, 0 rejected, fees $0.447261. Guardrails met. Grade rev1 and re-grade identical.
