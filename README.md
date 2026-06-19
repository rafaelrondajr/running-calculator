# PaceCalc — Running Pace Calculator

A runner-friendly calculator. Enter any two of **distance**, **finish time** and **pace**, and the third is computed instantly — along with everything else a runner needs.

## Features

- **Solve for pace, time, or distance** — e.g. 21 km in 2:30:00 → 7:08 /km
- **Pace & speed in both units** — min/km, min/mile, km/h, mph
- **Segment times** — 400 m track lap, 1 km, 1 mile, 5 km
- **Splits table** — cumulative per-km (or per-mile) splits at even pace, great for pace bands
- **Race predictions** — equivalent 5K / 10K / Half / Marathon times via the Riegel formula
- **Training paces** — easy, tempo, interval and long-run pace ranges derived from your result
- **Calories estimate** — optional, based on body weight
- Distance presets for 5K, 10K, Half Marathon and Marathon; km/miles toggle

## Usage

No build step, no dependencies — just open `index.html` in a browser.

## Formulas

- Pace = time ÷ distance (computed internally in seconds and kilometers)
- Riegel prediction: `T2 = T1 × (D2 / D1)^1.06`
- Training zones: multiples of predicted 5K race pace
- Calories ≈ weight (kg) × distance (km) × 1.036

All values assume an even pace and are estimates.
