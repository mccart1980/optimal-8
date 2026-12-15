# GPU films (RunPod)

The free GitHub machines film on their processors, at about 3 minutes a 1080 frame. A rented NVIDIA RTX 5090 with OptiX takes a few seconds a frame (RunPod Community Cloud, $0.69 an hour, billed by the second). It runs the same Blender (`render-lab/blender.json`, 4.5 LTS; the RTX 50 cards need 4.4 or later) on a machine whose driver supports CUDA 12.8 or later. Nothing here rents anything until you switch it on, and every limit is enforced by `tools/gpu_pod.py`.

## Switching it on (once, from your iPhone)

1. Make a RunPod account at runpod.io. Add credit with a card, $10 or less. Leave **auto-pay off**: with no credit left, nothing can run.
2. In RunPod, go to **Settings → API Keys** and create a key with permission to manage pods.
3. On github.com in Safari, open the repository, then **Settings → Secrets and variables → Actions → New repository secret**. Name it `RUNPOD_API_KEY`, paste the key, and save.

## Filming a GPU batch

Edit `render-lab/gpu-batch.json` on the `studio-render-lab` branch and commit it:

- `"approved": true` is your go-ahead for this batch. Set it back to `false` afterwards.
- `"exercises"`: the ids to film.
- `"max_spend_usd"`: the most this batch may cost ($2.50, under the £2 benchmark budget). The run refuses to start if its estimate is over this, and terminates every machine if spend reaches it.
- `"total_budget_usd"`: the most all GPU batches together may cost ($25, under the £20 total). Every run's spend is recorded in `render-lab/gpu/spend.json`, counted at the machines' full hourly price plus a minute, and a run that could take the total past this doesn't start.
- `"max_minutes"`: every machine stops at this time, whatever happens.
- `"max_rate_usd_an_hour"`: a machine priced above this is terminated at once.
- `"pods"`: how many GPUs to share the batch between. Cost stays about the same, and it finishes sooner.

The films land in `render-lab/output/films`, the 3D files in `render-lab/output/3d`, and the run's checks and timing in `render-lab/output/gpu/part-N`.

## What keeps the cost down

- Nothing starts without `"approved": true` and the key.
- The estimate must be under the cap before any machine is rented.
- Each machine terminates itself when its script ends (RunPod `restarts: NEVER`, `terminateOnExit`), and stops at `max_minutes` (`stopAt`).
- The GitHub run terminates every machine it started, in its own code and again in a separate clean-up step that runs even if the run fails or is cancelled.
- Your RunPod credit is the final limit, as long as auto-pay is off. Put no more than £20 of credit on the account.
