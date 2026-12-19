**English** | [Bahasa Indonesia](README-id.md)

# PreferenceRank
Sorting made better, powered by science.

## Introduction
PreferenceRank is a versatile and scientific tool for ranking anything you like, inspired by viral character/bias sorters but enhanced with a more rigorous approach. Rank your favorite characters, foods, movies, or travel destinations with precision and fun.

## How It Works
PreferenceRank sorts your items by comparing them in pairs. It uses an **Elo rating system**, specifically a **Bradley-Terry variant**, to assign a score to each item based on your choices. This provides a transparent and relative ranking that adapts with every decision you make. Scores use the Elo/Bradley-Terry scale centred on 1000 and are displayed inside a fixed **0–2000 window**: when a wide field would push the top above 2000 or the bottom below 0, every deviation from 1000 is compressed by one common factor, so the mean stays 1000, the order and the size of every gap survive, and the wider tail lands on the window edge. See the "Ranking Modes" section for more details on the comparison methods.

## Ranking Modes
PreferenceRank offers two distinct modes to sort your items:

- **Full Rank (Default):** Uses a comprehensive round-robin system (Battles = N(N-1)/2). Asks every pair exactly once and scores only those votes (a tie counts as half a win each). This guarantees coverage, not consistent preferences. Best for small lists (<20 items).

- **Quick Rank:** Uses **Ford-Johnson** for efficient, non-duplicating pair generation, combined with **shadow transitive wins** for superior accuracy.

### Algorithm Analysis
Based on a comparative analysis of **256 registered sorting providers** (see [ANALYSIS.md](ANALYSIS.md)), **Ford-Johnson** remains the practical **production knee point** for high-accuracy human preference ranking without redundant comparisons. The suite now includes nine web expansions: batch 3 (25), VQSort (1), batch 4 (24), batch 5 (20), batch 6 (17), batch 7 (4), batch 8 (32) — 7/8/16-ary heaps, 16/32-way merges, 4-pivot/Lomuto/Yaroslavskiy quicksorts, winner-tree/unbalanced merges, α-stack/α-merge, Sedgewick 1973/Pratt 2x3x5 shells, optimal/insertion/selection networks, Worst/Spaghetti/Bead/Flash/Proxmap/Interpolation/Ska/Spreadsort ports, Flansort/True Flansort/Logsort/Creasesort/Foldsort/Soheil/Corsort, plus Wave Sort, co-ranking mergesort, Bentley-McIlroy quicksort, and eleven further Shell gaps — and a **15-algorithm ninth expansion**: Pythonsort (CPython's galloping timsort), Java TimSort, 9-pivot and recursive-ninther quicksorts, 32-ary heap, 64-way merge, 3/4 enhanced-gap Shellsort, weight-balanced tree sort, and seven neo-sorting-wiki bogo variants (Baka, Nibi, Slice Bogo, Boto, True Pancake Bogo, Bowo, Pancake Bogosort). VQSort passed the independent correctness audit, but its row measures scalarized human comparisons—not SIMD throughput; source and fidelity caveats are documented in the research notes. Wall-clock runtime benchmark (N=200) is in research/runtime_results.txt. A dedicated web-sourced study of **LSD and MSD radix sort** (comparison-excluded, wall-clock only) with implementations and full-suite benchmark refresh is consolidated in [ANALYSIS.md](ANALYSIS.md) §4 — production knee unchanged.

**Comparison (N=100, 250 trials):**
| Algorithm | Avg Battles | Avg Kendall Tau |
|-----------|-------------|-----------------|
| Budgeted Merge Sort | 520.00 | 0.9643 |
| **Ford-Johnson (Quick)** | 526.95 | 1.0000 |
| Interpolation Sort | 530.13 | 1.0000 |
| Binary Insertion | 530.28 | 1.0000 |
| Binary Gnome | 530.34 | 1.0000 |
*Quick Rank reduces battles by ~89% compared to Full Rank while maintaining high ranking accuracy. Algorithms that produce duplicate comparisons are excluded from production to ensure maximum user efficiency.*

The benchmark compares results against a consistent reference order. Its accuracy figures are not guarantees for human votes that change or form cycles.

### Search Analysis
We also analyzed the efficiency of search algorithms within the context of comparison-based operations. Binary search achieves logarithmic efficiency ($O(\log N)$), significantly outperforming linear search ($O(N)$) as list sizes grow, which is critical for algorithms like Binary Insertion Sort. Detailed benchmarks for N=10, 100, and 1000 can be found in [ANALYSIS.md](ANALYSIS.md).

## Technical Details
PreferenceRank uses the **Minorization-Maximization (MM) algorithm** to find the Maximum Likelihood Estimate (MLE) for the Bradley-Terry model. This iterative approach ensures guaranteed convergence and efficient score calculations (O(N²) per iteration), maintaining accuracy and stability even for larger datasets without the computational overhead of matrix operations.

Based on a **knee point analysis**, the convergence threshold is set to 1e-7. This value provides an average reduction of ~43% in iteration counts compared to higher precision (1e-12) while ensuring log-strength errors remain well below the threshold for affecting rounded integer Elo scores.

## Quick Start
1. Download the `PreferenceRank.html` file from the repository.
2. Open the file in any modern web browser.
3. Start ranking your preferences!

## Key Features
- **Flexible Input**: Rank anything—characters, foods, movies, destinations, and more.
- **Two Ranking Modes**: Choose between a comprehensive "Full Rank" or an intelligent "Quick Rank" (see details above).
- **Scientific Scoring**: Utilizes the Bradley-Terry Elo rating system for accurate results.
- **Uncertainty Estimates**: Visualizes ranking confidence with "Rank Spread" and "Confidence Interval (CI)" details, available in both **Quick Rank** and **Full Rank** modes.
- **Matches Count**: View the number of battles each item participated in for deeper insights.
- **Letter Grades**: Optional letter grade system (S, A, B, C, D, E, F) cut at the field's quantiles with **the median on the B/C boundary**, so the better half of the list is B or above and the worse half C or below. The upper half keeps the normal cuts (≈2 / 14 / 34) and the lower tail is widened (22 / 15 / 10 / 3) so E always outnumbers F even on a 20-item list; lists shorter than eight items fall back to the absolute 250-point Elo ladder.
- **Undo and Ties**: Easily undo your last choice or allow for ties in the rankings.
- **Lightweight**: A single HTML file with no external dependencies, making it portable and fast.
- **Theme Options**: Choose between light, dark, or auto themes for a personalized experience.
- **Keyboard Shortcuts**: Use keyboard shortcuts for quicker selections during ranking.
- **Session Persistence**: A status message tells you whether your browser saved your progress locally.
- **Copy Results**: Easily copy your final ranking table to the clipboard with a single click.
- **Multi-language Support**: Available in English and Bahasa Indonesia.

For more than 64 items, scores appear first; request uncertainty estimates from the results screen if needed. If local storage fails, you can still finish in memory. Keep the tab open until you have copied your results.

## Customization
PreferenceRank is open source, allowing you to modify and adapt it as needed. Tweak the algorithm, redesign the UI, or add new functionality—it's all up to you.

## License
This project is licensed under the MIT License. See the `LICENSE` file for details.

## Contributor verification
With Node.js 22, run from the repository root:

```sh
cd verify
npm ci
npm run verify
```

## Contributions
Contributions are welcome! Feel free to fork the repository and submit a pull request. For major changes, please open an issue first to discuss your ideas.

## Feedback
If you have any feedback or suggestions, please reach out via the Issues section of the repository.
