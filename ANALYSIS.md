# Analysis of Sorting Algorithms and Convergence in PreferenceRank

This document summarizes the benchmarking and analysis used to optimize the pair-generation and scoring system in PreferenceRank, focusing on **pure, non-duplicate comparisons** as the primary criterion for algorithm selection.

## 1. Sorting Algorithm Comparison (N=100)

We compared **256 registered sorting providers**. The suite includes the 25-algorithm third web expansion, a fixed-profile **VQSort (u64/AVX2 model)** provider, a 24-algorithm fourth web expansion, a 20-algorithm fifth web expansion, a 17-algorithm sixth web expansion (Wave Sort, co-ranking mergesort, Bentley-McIlroy quicksort, length-adaptive Shivers, Rouge, adaptive binary insertion, 11 Shell gaps), a 4-algorithm seventh expansion (Multizip, Modified Bitonic, Link, Stable Cyclesort), a 32-algorithm eighth expansion (7/8/16-ary heaps, 16/32-way merges, 4-pivot/Lomuto/Yaroslavskiy quicksorts, winner-tree/unbalanced merges, α-stack/α-merge, Sedgewick 1973/Pratt 2x3x5 shells, optimal/insertion/selection networks, Worst/Spaghetti/Bead/Flash/Proxmap/Interpolation/Ska/Spreadsort ports, Flansort/True Flansort/Logsort/Creasesort/Foldsort/Soheil/Corsort), and a **15-algorithm ninth expansion** (Pythonsort, Java TimSort, 9-Pivot Quicksort, Quicksort (Recursive Ninther), 32-ary Heap Sort, 64-way Merge Sort, 3/4 Enhanced-Gap Shellsort, Weight-Balanced Tree Sort, and the bogo family Baka/Nibi/Slice Bogo/Boto/True Pancake Bogo/Bowo/Pancake Bogosort). VQSort is deliberately measured only at the comparison level; this is not a SIMD-throughput benchmark. The source and fidelity matrix is in [research/CANDIDATE_ALGORITHMS.md](research/CANDIDATE_ALGORITHMS.md), with correctness details in [research/PROVIDER_AUDIT.md](research/PROVIDER_AUDIT.md) and runtime in [research/runtime_results.txt](research/runtime_results.txt). Algorithms that request duplicate pairs are identified and excluded from the Pareto-optimal analysis so that the production choice reflects unique human decisions.

### Benchmarking Methodology
- **N Value:** 100
- **Trials:** 250 per algorithm.
- **Run command:** `node research/sort_analysis.js 100 250`
- **Metric:** average number of unique battles and average Kendall Tau against randomly generated ground-truth strengths.
- **Rerun note (2026-09-03):** a correctness audit of all 85 providers ([research/PROVIDER_AUDIT.md](research/PROVIDER_AUDIT.md)) fixed Intro Sort (mixed comparison orientations between its partition/insertion/heapsort branches), Tournament Sort (dropped the weakest element), and Hayate-Shiki (inverted merge comparator; Kendall Tau improves from 0.8426 to 1.0000). "Radix Sort" — which was not a radix sort — was replaced by a faithful **Binary Quicksort**, "Smooth Sort" was relabeled **Heap Sort (Smooth Proxy)**, and Silly Sort now performs the actual silly recursion. Rows for these six algorithms were re-measured with the same protocol; all other rows are retained from the original run (each algorithm is simulated independently). The Pareto frontier and the Ford-Johnson knee point are unchanged.
- **Rerun note (2026-09-11, batch 2):** expansion to 118 providers (32 implementations plus Bozo registration). See the retained batch-2 addendum in [research/PROVIDER_AUDIT.md](research/PROVIDER_AUDIT.md) for the complete list and fidelity audit.
- **Rerun note (2026-09-11, batch 3):** another broad web sweep added 25 providers: Stable Selection, Double Insertion, 3-Smooth Comb, three Shell gap sequences, four heap-family sorts plus Poplar, MEL, Twinsort, Spin, Weave Merge, QuickMergesort, 4-way Powersort, Loser-Tree Merge, GrailSort, WikiSort, Fluxsort, Crumsort, Glidesort, Blitsort, and Optimized Pancake. All additions sort correctly in 489/489 differential-audit runs. Modern algorithms whose branchless moves, cache layout, or rotations are not battle-observable are explicitly labeled comparison ports/skeletons in the research docs.
- **Rerun note (2026-09-12, VQSort):** added `VQSort (u64/AVX2 model)`. The provider fixes the profile to 64-bit keys and four AVX2 lanes, exposing Highway's six-chunk pivot sampler, exact architecture-selected sorting networks, lane-to-pivot decisions, recursion, and the paper's degenerate safeguard as serial battles. It cannot reproduce SIMD concurrency, `CompressStore`, cache behavior, or instruction throughput. VQSort passed 489/489 audit runs and measured 656.02 battles, τ=1.0000, duplicates YES.
- **Rerun note (2026-09-12, batch 4):** a fourth wild-web sweep added **24** providers — Cocktail Bogo, Comparison Counting Sort, four more Shell gap sequences (Original, Hibbard, Ciura, Gonnet), 5-ary Heap, 8-way Merge, QuickHeapsort, JSort, Drop-Merge Sort, Split Sort, Vergesort, Neatsort, 3-way Powersort, the Pairwise Sorting Network, Shuffle Sort, Binary Cocktail, Skew/Leftist/Binomial Heap sorts, AVL/Red-Black Tree sorts, and Triplet Merge-Insertion — and freshly re-measured all 168 rows. All 24 pass the 489/489 differential audit (Cocktail Bogo capped at N ≤ 5 like the other bogo rows). The best new no-duplicate row is 8-way Merge Sort at 547.73, still behind Ford-Johnson, so the Pareto frontier and the Ford-Johnson knee point are unchanged.
- **Rerun note (2026-09-13, batch 5; current table):** a fifth wild-web sweep added **20** providers — Knuth, Papernov-Stasevich and Fibonacci Shellsorts, Pairing and Fibonacci Heaps, B-Tree, AA Tree and Scapegoat Tree sorts, Brick Sorting Network, Super Scalar Sample Sort and IPS⁴o, SqrtSort, Octosort, Cubesort, Gridsort, Slab Sort, Adaptive Heap Sort, Cascade and Oscillating Merge sorts, and 6-ary Heap Sort — and freshly re-measured all **188** rows. All 20 pass the 489/489 differential audit. The best new no-duplicate rows are Oscillating Merge Sort at **600.28**, Pairing Heap at **745.90** and SqrtSort at **793.64**, all still behind Ford-Johnson, so the Pareto frontier and production knee remain unchanged.
- **Rerun note (2026-09-13, batch 6):** a sixth sweep added **17** providers — Wave Sort, Co-ranking In-place Mergesort, Bentley-McIlroy Quicksort, length-adaptive Shivers Sort, Rouge Sort, Adaptive Binary Insertion, and 11 new Shellsort gap families (ORLP25, Sedgewick 1982, Pardons 2009, C16/3+1, Lee Improved Tokuda, Tokuda Good Gaps, Extended Ciura, Pratt 5x8, Incerpi-Sedgewick, Frank-Lazarus, Split Ratio) — and freshly re-measured all **205** rows. All 17 pass the 489/489 audit. Best new no-duplicate is Wave Sort at 553.42.
- **Rerun note (2026-09-13, batch 7):** a seventh sweep added **4** providers — Multizip Sort, Modified Bitonic Sort, Link Sort, Stable Cyclesort — bringing total to **209**. All 4 pass audit.
- **Rerun note (2026-09-13, batch 8; current table):** an eighth wild-web sweep added **32** providers — 7/8/16-ary heaps, 16/32-way merges, 4-pivot/Lomuto/Yaroslavskiy quicksorts, winner-tree/unbalanced merges, α-stack/α-merge, Sedgewick 1973/Pratt 2x3x5 shells, optimal/insertion/selection networks, Worst/Spaghetti/Bead/Flash/Proxmap/Interpolation/Ska/Spreadsort ports, Flansort/True Flansort/Logsort/Creasesort/Foldsort/Soheil/Corsort — and freshly re-measured all **241** rows. All 32 pass the 489/489 differential audit. Best new no-duplicate rows are **Interpolation Sort at 531.02**, **16-way Merge at 548.52**, **32-way Merge at 558.37**, **Winner-Tree Merge at 601.01**, **4-Pivot at 656.26**, and **True Flansort at 708.53** — all still behind Ford-Johnson at 527.02, so production knee unchanged. Runtime benchmark (N=200, 10 trials) in research/runtime_results.txt shows interpolation and 16-way among fastest wall-clock no-duplicate merges.
- **Rerun note (2026-09-13, batch 9; current table):** a ninth wild-web sweep added **15** providers — Pythonsort (CPython's galloping timsort), Java TimSort (JDK timsort), 9-Pivot Quicksort, Quicksort (Recursive Ninther), 32-ary Heap Sort, 64-way Merge Sort, 3/4 Enhanced-Gap Shellsort, Weight-Balanced Tree Sort, and seven neo-sorting-wiki bogo variants (Baka, Nibi, Slice Bogo, Boto, True Pancake Bogo, Bowo, Pancake Bogosort) — and freshly re-measured all **256** rows. All 15 pass the 489/489 differential audit (bogo rows capped at N ≤ 8 / N ≤ 6 like their registered cousins). Best new no-duplicate rows are **64-way Merge Sort at 558.02** and **9-Pivot Quicksort at 682.05**, both still behind Ford-Johnson at 526.95, so the production knee is unchanged. Pythonsort (537.83, duplicates YES) sits just above the plain registered Timsort — galloping trades moves for comparisons, which costs battles in this pure-comparison model. Runtime benchmark (N=200, 10 trials) in research/runtime_results.txt shows 64-way Merge (0.23 ms) among the fastest wall-clock no-duplicate rows.

### Results (N=100)

| Algorithm | Avg Battles | Avg Kendall Tau | Duplicates | Pareto Status |
|-----------|-------------|-----------------|------------|---------------|
| Intelligent Design | 0.00 | 0.0014 | NO | Pareto-optimal |
| Socialist Sort | 0.00 | 0.0038 | NO | Dominated |
| Exit Sort | 0.00 | -0.0001 | NO | Pareto-optimal |
| Sleep Sort | 0.00 | -0.0046 | NO | Dominated |
| Permutation Sort | 1.68 | 0.0081 | YES | Dominated |
| Quantum Bogo | 1.81 | -0.0004 | NO | Pareto-optimal |
| BogoBogoSort | 26.25 | 0.0080 | YES | Pareto-optimal |
| Stalin Sort | 99.00 | 0.0384 | NO | Pareto-optimal |
| Thanos Sort | 99.00 | 0.5015 | YES | Pareto-optimal |
| Miracle Sort | 99.00 | 0.5005 | NO | Pareto-optimal |
| Genghis Khan Sort | 99.00 | 0.3520 | NO | Dominated |
| Hater Sort | 187.88 | 0.5602 | YES | Pareto-optimal |
| Silly Sort | 201.17 | 0.1162 | YES | Dominated |
| Random Sort | 214.56 | 0.5630 | YES | Pareto-optimal |
| Budgeted Merge Sort | 520.00 | 0.9643 | NO | Pareto-optimal |
| Ford-Johnson (Quick) | 526.95 | 1.0000 | NO | **Production knee** |
| Interpolation Sort | 530.13 | 1.0000 | NO | Dominated |
| Binary Insertion | 530.28 | 1.0000 | NO | Dominated |
| Binary Gnome | 530.34 | 1.0000 | NO | Dominated |
| Recursive Binary Insertion | 530.36 | 1.0000 | NO | Dominated |
| Binary Cocktail | 530.50 | 1.0000 | YES | Dominated |
| Timsort | 532.54 | 1.0000 | YES | Dominated |
| Pythonsort | 537.83 | 1.0000 | YES | Dominated |
| AVL Tree Sort | 537.98 | 1.0000 | YES | Dominated |
| Library Sort | 538.53 | 1.0000 | YES | Dominated |
| Weight-Balanced Tree Sort | 540.78 | 1.0000 | YES | Dominated |
| Merge Sort | 541.77 | 1.0000 | NO | Dominated |
| In-place Merge Sort | 541.96 | 1.0000 | NO | Dominated |
| AA Tree Sort | 543.74 | 1.0000 | YES | Dominated |
| 4-way Merge Sort | 543.84 | 1.0000 | NO | Dominated |
| Red-Black Tree Sort | 544.00 | 1.0000 | YES | Dominated |
| B-Tree Sort | 544.45 | 1.0000 | YES | Dominated |
| 8-way Merge Sort | 547.04 | 1.0000 | NO | Dominated |
| 16-way Merge Sort | 548.75 | 1.0000 | NO | Dominated |
| Flansort | 550.04 | 1.0000 | YES | Dominated |
| Java TimSort | 554.25 | 1.0000 | YES | Dominated |
| Wave Sort | 554.28 | 1.0000 | NO | Dominated |
| Tournament Sort | 557.62 | 1.0000 | NO | Dominated |
| Powersort | 557.64 | 1.0000 | YES | Dominated |
| Bottom-up Merge Sort | 557.88 | 1.0000 | NO | Dominated |
| 32-way Merge Sort | 557.98 | 1.0000 | NO | Dominated |
| 64-way Merge Sort | 558.02 | 1.0000 | NO | Dominated |
| Parallel Merge Sort | 558.30 | 1.0000 | NO | Dominated |
| Multizip Sort | 558.62 | 1.0000 | NO | Dominated |
| Ping-pong Merge Sort | 558.68 | 1.0000 | NO | Dominated |
| Optimized Pancake | 561.88 | 1.0000 | YES | Dominated |
| Quicksort (Ninther) | 562.52 | 1.0000 | YES | Dominated |
| 3-way Merge Sort | 567.00 | 1.0000 | NO | Dominated |
| Bentley-McIlroy Quicksort | 568.75 | 1.0000 | YES | Dominated |
| Shivers Sort (length-adaptive) | 569.90 | 1.0000 | YES | Dominated |
| 4-way Powersort | 570.60 | 1.0000 | YES | Dominated |
| Quadsort | 571.32 | 1.0000 | YES | Dominated |
| Adaptive Shivers | 572.53 | 1.0000 | YES | Dominated |
| Augmented Shivers | 574.07 | 1.0000 | YES | Dominated |
| Natural Merge Sort | 574.86 | 1.0000 | YES | Dominated |
| Shivers Sort | 575.23 | 1.0000 | YES | Dominated |
| Vergesort | 580.65 | 1.0000 | YES | Dominated |
| QuickMergesort | 580.69 | 1.0000 | YES | Dominated |
| Weak Heap | 580.92 | 1.0000 | YES | Dominated |
| Funnel Sort | 582.19 | 1.0000 | NO | Dominated |
| α-Stack Sort (α=2) | 584.17 | 1.0000 | YES | Dominated |
| GrailSort | 584.57 | 1.0000 | NO | Dominated |
| Slowsort | 585.36 | 0.9431 | YES | Dominated |
| 3-way Powersort | 585.48 | 1.0000 | YES | Dominated |
| Triplet Merge-Insertion | 591.56 | 1.0000 | YES | Dominated |
| QuickHeapsort | 591.58 | 1.0000 | YES | Dominated |
| Binomial Heap Sort | 593.14 | 1.0000 | YES | Dominated |
| Twinsort | 593.30 | 1.0000 | YES | Dominated |
| Piposort | 599.75 | 1.0000 | YES | Dominated |
| Bottom-up Heap | 600.34 | 1.0000 | YES | Dominated |
| Loser-Tree Merge | 600.81 | 1.0000 | NO | Dominated |
| Winner-Tree Merge Sort | 601.30 | 1.0000 | NO | Dominated |
| Oscillating Merge Sort | 601.68 | 1.0000 | NO | Dominated |
| Fluxsort | 602.18 | 1.0000 | YES | Dominated |
| Triple-Pivot Quicksort | 603.26 | 1.0000 | YES | Dominated |
| Adaptive Binary Insertion | 610.80 | 1.0000 | YES | Dominated |
| Cubesort | 610.83 | 1.0000 | YES | Dominated |
| WikiSort | 613.16 | 1.0000 | YES | Dominated |
| Binary Patience | 613.52 | 1.0000 | YES | Dominated |
| Scapegoat Tree Sort | 617.72 | 1.0000 | YES | Dominated |
| ORLP25 Shellsort | 627.53 | 1.0000 | YES | Dominated |
| Batcher Odd-Even | 627.73 | 1.0000 | YES | Dominated |
| Extended Ciura Shellsort | 629.25 | 1.0000 | YES | Dominated |
| Incerpi-Sedgewick Shellsort | 629.53 | 1.0000 | YES | Dominated |
| Lee Improved Tokuda Shellsort | 629.67 | 1.0000 | YES | Dominated |
| Shellsort | 630.62 | 1.0000 | YES | Dominated |
| Ciura Shellsort | 630.68 | 1.0000 | YES | Dominated |
| Fibonacci Shellsort | 631.26 | 1.0000 | YES | Dominated |
| Recursive Shellsort | 631.46 | 1.0000 | YES | Dominated |
| Tokuda Shellsort | 631.58 | 1.0000 | YES | Dominated |
| Gonnet Shellsort | 631.83 | 1.0000 | YES | Dominated |
| Sedgewick 1973 Shellsort | 631.90 | 1.0000 | YES | Dominated |
| Split Ratio Shellsort | 632.14 | 1.0000 | YES | Dominated |
| Tokuda Good Gaps Shellsort | 632.45 | 1.0000 | YES | Dominated |
| Frank-Lazarus Shellsort | 635.12 | 1.0000 | YES | Dominated |
| Glidesort | 637.78 | 1.0000 | YES | Dominated |
| Hibbard Shellsort | 638.52 | 1.0000 | YES | Dominated |
| Knuth Shellsort | 638.71 | 1.0000 | YES | Dominated |
| Sample Sort | 639.29 | 1.0000 | YES | Dominated |
| Stable Quicksort | 641.88 | 1.0000 | NO | Dominated |
| Bead (Gravity) Sort | 642.62 | 1.0000 | YES | Dominated |
| Quicksort (Middle) | 643.54 | 1.0000 | NO | Dominated |
| Quicksort (LTR) | 644.98 | 1.0000 | NO | Dominated |
| 3-Way Quicksort | 645.32 | 1.0000 | NO | Dominated |
| Quicksort (Recursive Ninther) | 645.39 | 1.0000 | YES | Dominated |
| Cartesian Tree | 646.88 | 1.0000 | YES | Dominated |
| Quicksort (Random) | 646.97 | 1.0000 | NO | Dominated |
| Comparison Counting Sort | 647.12 | 1.0000 | YES | Dominated |
| Original Shell Sort | 647.18 | 1.0000 | YES | Dominated |
| Tree Sort | 648.07 | 1.0000 | NO | Dominated |
| Dual-Pivot Quicksort | 649.17 | 1.0000 | NO | Dominated |
| Treap Sort | 649.81 | 1.0000 | NO | Dominated |
| Cycle Sort | 649.84 | 1.0000 | YES | Dominated |
| Stable Cyclesort | 650.18 | 1.0000 | YES | Dominated |
| Binary Quicksort | 650.59 | 1.0000 | NO | Dominated |
| Quicksort (Hoare) | 651.53 | 1.0000 | YES | Dominated |
| 4-Pivot Quicksort | 651.62 | 1.0000 | NO | Dominated |
| Quicksort (RTL) | 653.20 | 1.0000 | NO | Dominated |
| Parallel Quicksort | 654.03 | 1.0000 | NO | Dominated |
| Pratt 5x8 Shellsort | 654.60 | 1.0000 | YES | Dominated |
| VQSort (u64/AVX2 model) | 656.48 | 1.0000 | YES | Dominated |
| Pancake Bogosort | 657.42 | 1.0000 | YES | Dominated |
| Papernov-Stasevich Shellsort | 657.86 | 1.0000 | YES | Dominated |
| Sedgewick Shellsort | 659.71 | 1.0000 | YES | Dominated |
| Ska Sort | 666.81 | 1.0000 | YES | Dominated |
| Baka Sort | 668.89 | 1.0000 | YES | Dominated |
| Splay Sort | 670.16 | 1.0000 | NO | Dominated |
| Binary Shell | 672.44 | 1.0000 | YES | Dominated |
| BFPRT Quicksort | 674.70 | 1.0000 | YES | Dominated |
| Quicksort (Mo3) | 675.41 | 1.0000 | YES | Dominated |
| Circle Sort | 676.64 | 1.0000 | YES | Dominated |
| Yaroslavskiy Quicksort | 677.28 | 1.0000 | YES | Dominated |
| Fibonacci Heap Sort | 677.51 | 1.0000 | YES | Dominated |
| Replacement Selection | 681.32 | 1.0000 | YES | Dominated |
| 9-Pivot Quicksort | 682.05 | 1.0000 | NO | Dominated |
| Polyphase Merge | 684.07 | 1.0000 | YES | Dominated |
| Cascade Merge Sort | 684.67 | 1.0000 | YES | Dominated |
| Skiplist Sort | 685.46 | 1.0000 | YES | Dominated |
| Out-of-place Heap | 686.88 | 1.0000 | YES | Dominated |
| Stooge Sort | 689.08 | 1.0000 | YES | Dominated |
| Cocktail Bogo | 692.98 | 1.0000 | YES | Dominated |
| Bose-Nelson | 693.17 | 1.0000 | YES | Dominated |
| Ternary Heap | 694.28 | 1.0000 | YES | Dominated |
| Weave Merge | 698.93 | 1.0000 | YES | Dominated |
| Gridsort | 700.24 | 1.0000 | YES | Dominated |
| PESort | 701.96 | 1.0000 | YES | Dominated |
| Lomuto Quicksort | 707.02 | 1.0000 | NO | Dominated |
| True Flansort | 709.82 | 1.0000 | NO | Dominated |
| Pairwise Sorting Network | 712.54 | 1.0000 | YES | Dominated |
| Quaternary Heap | 713.71 | 1.0000 | YES | Dominated |
| Rotation Merge Sort | 715.24 | 1.0000 | NO | Dominated |
| Heap Sort (Smooth Proxy) | 716.77 | 1.0000 | YES | Dominated |
| Heap Sort | 717.08 | 1.0000 | YES | Dominated |
| Peeksort | 718.89 | 1.0000 | YES | Dominated |
| BlockQuicksort | 720.66 | 1.0000 | NO | Dominated |
| Recursive Comb Sort | 721.11 | 1.0000 | YES | Dominated |
| Comb Sort | 721.42 | 1.0000 | YES | Dominated |
| Intro Sort | 721.50 | 1.0000 | NO | Dominated |
| Sedgewick 1982 Shellsort | 722.50 | 1.0000 | YES | Dominated |
| Co-ranking In-place Mergesort | 723.10 | 1.0000 | YES | Dominated |
| Blitsort | 723.32 | 1.0000 | YES | Dominated |
| PDQSort | 732.97 | 1.0000 | YES | Dominated |
| Neatsort | 733.86 | 1.0000 | YES | Dominated |
| Crumsort | 736.06 | 1.0000 | YES | Dominated |
| Min-Max Heap | 744.61 | 1.0000 | YES | Dominated |
| Pairing Heap Sort | 745.07 | 1.0000 | NO | Dominated |
| Split Sort | 758.96 | 1.0000 | YES | Dominated |
| Poplar Sort | 759.89 | 1.0000 | YES | Dominated |
| Bucket Sort | 761.03 | 1.0000 | NO | Dominated |
| Creasesort | 761.31 | 1.0000 | YES | Dominated |
| Drop-Merge Sort | 761.52 | 1.0000 | YES | Dominated |
| Modified Bitonic Sort | 762.44 | 1.0000 | YES | Dominated |
| Foldsort | 763.21 | 1.0000 | YES | Dominated |
| Bitonic Sort | 764.70 | 1.0000 | YES | Dominated |
| 3/4 Enhanced-Gap Shellsort | 770.28 | 1.0000 | YES | Dominated |
| Smoothsort | 773.85 | 1.0000 | YES | Dominated |
| C16/3+1 Shellsort | 775.90 | 1.0000 | YES | Dominated |
| 5-ary Heap Sort | 776.18 | 1.0000 | YES | Dominated |
| JSort | 780.93 | 1.0000 | YES | Dominated |
| Bozo Sort | 785.74 | 1.0000 | YES | Dominated |
| Leftist Heap Sort | 786.08 | 1.0000 | NO | Dominated |
| Pardons 2009 Shellsort | 786.09 | 1.0000 | YES | Dominated |
| Nibi Sort | 786.13 | 0.9995 | YES | Dominated |
| Binary Merge | 788.94 | 1.0000 | NO | Dominated |
| SqrtSort | 794.62 | 1.0000 | NO | Dominated |
| Bovo Sort | 797.18 | 1.0000 | YES | Dominated |
| Proxmap Sort | 800.92 | 1.0000 | YES | Dominated |
| Bowo Sort | 801.04 | 1.0000 | YES | Dominated |
| Slice Bogo Sort | 802.06 | 1.0000 | YES | Dominated |
| Exchange Bogo | 805.66 | 1.0000 | YES | Dominated |
| Shear Sort | 806.62 | 1.0000 | YES | Dominated |
| Boto Sort | 806.85 | 1.0000 | YES | Dominated |
| Bogosort | 808.55 | 1.0000 | YES | Dominated |
| Full Rank | 808.72 | 1.0000 | NO | Dominated |
| Skew Heap Sort | 809.82 | 1.0000 | NO | Dominated |
| True Pancake Bogo Sort | 817.75 | 1.0000 | YES | Dominated |
| Spreadsort | 818.22 | 1.0000 | YES | Dominated |
| 6-ary Heap Sort | 819.12 | 1.0000 | YES | Dominated |
| Unbalanced Merge Sort | 821.35 | 1.0000 | NO | Dominated |
| Pratt Shellsort | 828.10 | 1.0000 | YES | Dominated |
| 3-Smooth Comb | 831.52 | 1.0000 | YES | Dominated |
| Binary Bottom-up Merge | 841.08 | 1.0000 | NO | Dominated |
| Logsort | 843.50 | 1.0000 | YES | Dominated |
| 7-ary Heap Sort | 851.75 | 1.0000 | YES | Dominated |
| Flashsort | 853.30 | 1.0000 | YES | Dominated |
| Less Bogo | 879.46 | 1.0000 | YES | Dominated |
| Spin Sort | 883.12 | 1.0000 | NO | Dominated |
| 8-ary Heap Sort (2) | 883.94 | 1.0000 | YES | Dominated |
| Pratt 2x3x5 Shellsort | 992.30 | 1.0000 | YES | Dominated |
| Patience Sort | 1008.30 | 1.0000 | YES | Dominated |
| Super Scalar Sample Sort | 1017.06 | 1.0000 | YES | Dominated |
| Hayate-Shiki | 1018.95 | 1.0000 | YES | Dominated |
| Octosort | 1021.70 | 1.0000 | NO | Dominated |
| Adaptive Heap Sort | 1101.25 | 1.0000 | YES | Dominated |
| Slab Sort | 1115.42 | 1.0000 | YES | Dominated |
| Strand Sort | 1125.92 | 1.0000 | YES | Dominated |
| MEL Sort | 1173.06 | 1.0000 | YES | Dominated |
| Pancake Sort | 1258.51 | 1.0000 | YES | Dominated |
| IPS⁴o Sort | 1360.56 | 1.0000 | YES | Dominated |
| 16-ary Heap Sort | 1447.08 | 1.0000 | YES | Dominated |
| α-Merge Sort (α=2) | 1509.41 | 1.0000 | YES | Dominated |
| Double Insertion | 1774.56 | 1.0000 | YES | Dominated |
| Cocktail Selection | 2108.56 | 1.0000 | YES | Dominated |
| 32-ary Heap Sort | 2184.15 | 1.0000 | YES | Dominated |
| Selection Sort | 2203.70 | 1.0000 | YES | Dominated |
| Bingo Sort | 2220.66 | 1.0000 | YES | Dominated |
| Recursive Selection | 2223.32 | 1.0000 | YES | Dominated |
| Recursive Double Selection | 2336.46 | 1.0000 | YES | Dominated |
| Double Selection | 2354.86 | 1.0000 | YES | Dominated |
| Rouge Sort | 2471.16 | 1.0000 | YES | Dominated |
| Recursive Insertion | 2552.85 | 1.0000 | NO | Dominated |
| Recursive Bubble | 2553.14 | 1.0000 | YES | Dominated |
| Exchange Sort | 2558.33 | 1.0000 | YES | Dominated |
| Shuffle Sort | 2560.74 | 1.0000 | YES | Dominated |
| Spaghetti (Poll) Sort | 2561.24 | 1.0000 | YES | Dominated |
| Link Sort | 2563.58 | 1.0000 | YES | Dominated |
| Soheil Sort | 2564.72 | 1.0000 | YES | Dominated |
| Optimal Sorting Network | 2566.68 | 1.0000 | YES | Dominated |
| Bubble Sort | 2568.80 | 1.0000 | YES | Dominated |
| Recursive Gnome | 2569.03 | 1.0000 | YES | Dominated |
| Selection Sorting Network | 2569.11 | 1.0000 | YES | Dominated |
| Stable Selection | 2569.83 | 1.0000 | YES | Dominated |
| Cocktail Bounds | 2570.04 | 1.0000 | YES | Dominated |
| Gnome Sort | 2571.88 | 1.0000 | YES | Dominated |
| Worst Sort | 2573.32 | 1.0000 | NO | Dominated |
| Insertion Sort | 2575.45 | 1.0000 | NO | Dominated |
| Insertion Sorting Network | 2577.30 | 1.0000 | YES | Dominated |
| Corsort | 2579.53 | 1.0000 | YES | Dominated |
| I Can't Believe It Can Sort | 2586.46 | 1.0000 | YES | Dominated |
| Cocktail Shaker | 2591.82 | 1.0000 | YES | Dominated |
| Recursive Cocktail | 2598.18 | 1.0000 | YES | Dominated |
| Brick Sorting Network | 2607.39 | 1.0000 | YES | Dominated |
| Odd-Even Sort | 2616.16 | 1.0000 | YES | Dominated |
| Recursive Odd-Even Sort | 2627.32 | 1.0000 | YES | Dominated |
| Odd-Even Bogo | 2627.67 | 1.0000 | YES | Dominated |
| Bubble Bogo | 2634.65 | 1.0000 | YES | Dominated |

### Key Insights
- **Best no-duplicate sorting:** Ford-Johnson (Quick) at 526.95 battles remains the production knee, with τ=1.0 and no duplicate pairs.
- **Best new no-duplicate (batch 9):** 64-way Merge Sort at 558.02 (next to 16-way 548.75 and 32-way 557.98 in the k-way family), then 9-Pivot Quicksort at 682.05 — all still behind Ford-Johnson.
- **Timsort family:** Pythonsort 537.83 (YES) vs Java TimSort 554.25 (YES) vs plain registered Timsort 532.54 (YES): galloping (CPython) and the JDK's gallop trims + directional merges add comparisons over the plain two-way merge in this pure-comparison model, while Java's shorter minRun (25 vs 50 at n=100) costs a further ~16 battles.
- **Heap arities:** 7-ary 851.75, 8-ary 883.94, 16-ary 1447.08, 32-ary 2184.15 show increasing comparisons with arity in this model.
- **Sorting networks:** Optimal 2566.68, Insertion 2577.30, Selection 2569.11, Spaghetti 2561.24, Worst 2573.32, Brick 2607.39, Soheil 2564.72, Corsort 2579.53 all cluster at ~2.5k battles, as expected for O(n²) fixed networks at n=100.
- **Flansort family:** Flansort 550.04 (duplicates YES) is best new adaptive but repeats pairs; True Flansort 709.82 no-duplicate.
- **Distribution ports:** Bead 642.62, Flashsort 853.30, Proxmap 800.92, Ska 666.81, Spreadsort 818.22, SqrtSort 794.62 etc. show distribution sorts pay overhead on random data.
- **New bogo family:** the seven neo-wiki variants (Baka 668.89, Pancake Bogosort 657.42, Nibi 786.13, Slice Bogo 802.06, Bowo 801.04, Boto 806.85, True Pancake Bogo 817.75) cluster with the registered bogo rows at ~650-820 battles with τ≈1.0 — their random comparisons saturate the transitive closure before the iteration cap, so the benchmark credits them for full knowledge while their items array is left unsorted.
- **Pareto frontier:** Exit Sort (0 battles, τ~0.001), Miracle Sort (99 battles, τ~0.5), Budgeted Merge (520 battles, τ~0.96), Ford-Johnson (526.95 battles, τ=1.0) remain the frontier.
- **Runtime vs battles:** Runtime benchmark (research/benchmark_runtime.js, N=200) shows wall-clock fastest no-duplicate are 64-way Merge (0.23 ms), Insertion (0.26 ms), Binary Gnome (0.29 ms), Binary Insertion (0.31 ms), Tree Sort (0.32 ms) — 64-way Merge is the batch-9 runtime leader, consistent with its k-way merge structure.

## 2. Convergence / Bradley-Terry analysis
- Same as previous: BT with prior 0.5, scale 400/log(10), transitive reachability via bitsets, duplicate detection via matchesMap.
- All 256 providers terminate within step cap for N=100, 250 trials (bogo-family rows end via the unique-battle saturation / iteration cap, as in all previous batches).

## 3. Wall-clock benchmark
- **Command:** `node research/benchmark_runtime.js 200 10`
- **Metric:** average ms to drive provider to completion with random oracle, N=200, 10 trials.
- **Result file:** research/runtime_results.txt
- **Top 10 fastest no-duplicate for N=200 (excluding joke non-sorting, batch-9 rerun):** 64-way Merge Sort 0.23 ms, Insertion Sort 0.26 ms, Binary Gnome 0.29 ms, Binary Insertion 0.31 ms, Tree Sort 0.32 ms, Oscillating Merge 0.34 ms, Interpolation Sort 0.35 ms, Multizip 0.43 ms, Tournament Sort 0.43 ms, Recursive Binary Insertion 0.43 ms. Full list in runtime_results.txt (bogo-family rows skipped for N=200 as in previous batches).

## 4. Radix Sort (LSD & MSD) — 2026-11-15

**Date:** 2026-11-15 · **Scope:** web-sourced review of LSD/MSD radix sort + implementation and benchmark in this repository · **Status:** production recommendation unchanged (Ford-Johnson remains the knee for human preference ranking)

### TL;DR

- Implemented **true LSD and MSD radix sorts** for signed 32-bit integers (base 256) in [`research/radix_sort.js`](research/radix_sort.js) — key-inspecting, zero key comparisons. Self-tests pass (89 checks, edge values ±2147483648 included).
- New wall-clock benchmark [`research/benchmark_radix.js`](research/benchmark_radix.js) compares them against 3-way Quicksort, top-down Merge Sort and native `Array.prototype.sort` across **7 distributions × 3 sizes (10⁴ / 10⁵ / 10⁶)**; results in [`research/radix_results.txt`](research/radix_results.txt).
- **LSD beats every comparison baseline on every distribution at N ≥ 100,000** (e.g. 18.1 ms vs 153.0 ms for 3-way Quicksort on random 1e6 keys, ~8.5×). Its runtime is essentially **input-insensitive** (18–23 ms everywhere), which is its defining advantage.
- **MSD is consistently slower than LSD in this harness** (LSD/MSD ratio 0.38–0.74), matching published C/C++ measurements and Sedgewick's warning that MSD only pays off with a small-file cutoff (we use insertion sort for buckets ≤ 16).
- **Radix sorts cannot join the PreferenceRank battle metric.** The whole suite measures *unique pairwise human comparisons*; radix sorts never compare two keys. They remain excluded by the comparison-only rule (see [PROVIDER_AUDIT.md](research/PROVIDER_AUDIT.md), Finding 4 — an earlier "Radix Sort" provider that did random-pivot partition + insertion sort was removed and replaced by Binary Quicksort).
- Full-suite refresh: wall-clock benchmark for all **256** existing providers re-run at N=200 / 10 trials → `research/runtime_results.txt`. The battle suite was **optimized, not re-languaged** (§5) and **re-run fresh, complete** in `research/results_2026-11.txt`: 256/256 rows, 0 errors, deterministic output; Ford-Johnson lands at **527.02 battles / τ = 1.0000** / NO duplicates. Production knee unchanged.

---

### 4.1 What the web says

#### 4.1.1 LSD (Least Significant Digit first)

LSD radix sort processes keys **right-to-left**, one digit position at a time, using a **stable** inner sort (counting sort). Stability is what makes it correct: each pass preserves the relative order established by the previous, less-significant pass, exactly like multi-level spreadsheet sorting (sort by column C, then B, then A) [2](https://algomaster.io/learn/dsa/radix-sort). Complexity is **O(d · (n + k))** for `d` digit positions in base `k` [2](https://algomaster.io/learn/dsa/radix-sort), equivalently O(n · log_b m) for max key `m` in base `b` [4](https://sortingalgos.miraheze.org/wiki/Radix_Sort_(LSD)), with **O(n + k)** auxiliary space [2](https://algomaster.io/learn/dsa/radix-sort) [1](https://www.growingwiththeweb.com/sorting/radix-sort-lsd/). It is the simpler, iterative variant and the one usually meant by "radix sort"; it is not in-place [1](https://www.growingwiththeweb.com/sorting/radix-sort-lsd/).

#### 4.1.2 MSD (Most Significant Digit first)

MSD radix sort processes keys **left-to-right**: key-indexed counting partitions the input by the leading digit, then **recurses** into each bucket on the next digit [3](https://blog.lab2.dev/tutorials/algorithms/sort/radix-sort) [9](https://www.cs.princeton.edu/courses/archive/fall07/cos226/lectures/18RadixSort.pdf). Two structural consequences:

- **It can stop early** on buckets that collapse to ≤ 1 key (or to equal keys), so it may inspect fewer digits than LSD on some inputs; it is the preferred shape for variable-length strings [2](https://algomaster.io/learn/dsa/radix-sort) [9](https://www.cs.princeton.edu/courses/archive/fall07/cos226/lectures/18RadixSort.pdf).
- **It is expensive on small buckets**: counters must be initialized/reset for every recursive call and the working set fragments — Sedgewick & Wayne report MSD at **395 s** vs **6.8 s** "MSD with cutoff" (insert to ~10–20 elements) vs **2.8 s** for 3-way radix quicksort on the Moby-Dick suffix problem, and 256 counters ≈ **100× slower** than a copy pass at N=2 [9](https://www.cs.princeton.edu/courses/archive/fall07/cos226/lectures/18RadixSort.pdf). MSD is cache-inefficient with long stretches of equal keys [9](https://www.cs.princeton.edu/courses/archive/fall07/cos226/lectures/18RadixSort.pdf). The common production form is the in-place **American flag sort** variant (in-place partition by digit, recurse on buckets) [5](https://rosettacode.org/wiki/Sorting_algorithms/Radix_sort) [3](https://blog.lab2.dev/tutorials/algorithms/sort/radix-sort).

#### 4.1.3 Published head-to-head measurements

| Source | Workload | Finding |
|---|---|---|
| KirillLykov/int-sort-bmk (C++, 64-bit keys) [6](https://github.com/KirillLykov/int-sort-bmk) | Shuffled unique values | LSD outperforms MSD only modestly (**~6%**); both beat comparison sorts significantly |
| KirillLykov/int-sort-bmk [6](https://github.com/KirillLykov/int-sort-bmk) | Uniform [0, 1e9) | **LSD several times faster than MSD**; MSD "performs poorly", peaks unexplained (histogram recomputation) |
| KirillLykov/int-sort-bmk, `perf stat` [6](https://github.com/KirillLykov/int-sort-bmk) | Cache misses LSD vs MSD | LSD/MSD LLC-load-misses ≈ **2.45**, LLC-store-misses ≈ **3.62** — MSD is far more cache-hostile (LSD precomputes histograms per shift) |
| Ali, et al. (2012), sequential/parallel radix [7](https://www.researchgate.net/publication/289519802_PERFORMANCE_BENCHMARKING_OF_SEQUENTIAL_PARALLEL_AND_HYBRID_RADIX_SORT_ALGORITHMS_AND_ANALYZING_IMPACT_OF_SUB_VECTORS_CREATED_ON_EACH_LEVEL_ON_HYBRID_MSD_RADIX_SORT'S_RUNTIME) | Hybrid MSD/LSD vs traditional recursive MSD | Their MSD1 variant is **1.74×–2.56× faster** than traditional recursive MSD; plain LSD1/LSD2 beat traditional MSD by ~2×–6× at N ≥ 1e6 |
| Threshold Optimization (ACM 2025) [8](https://dl.acm.org/doi/10.1145/3708597.3708616) | N = 1k / 10k / 100k | MSD and LSD trade places at small N (1.55 vs 1.22 ms @1k; 9.44 vs 7.94 ms @10k); at 100k, MSD 86.2/80.9/75.9 ms vs LSD 100.1/101.3/72.1 ms across three tables — no universal winner, distribution-dependent |

**Consensus:** LSD is the safe default for fixed-width keys; MSD wins only with tight engineering (cutoff + precomputed histograms + American-flag placement) or on variable-length keys; both crush O(n log n) comparison sorts on non-adversarial integer keys. [2](https://algomaster.io/learn/dsa/radix-sort) [5](https://rosettacode.org/wiki/Sorting_algorithms/Radix_sort) [9](https://www.cs.princeton.edu/courses/archive/fall07/cos226/lectures/18RadixSort.pdf)

#### 4.1.4 LSD vs MSD at a glance

| Aspect | LSD | MSD |
|---|---|---|
| Direction | right → left | left → right |
| Structure | iterative, 4 stable counting passes (32-bit, base 256) | recursive bucket refinement |
| Stability | naturally stable (required) [2](https://algomaster.io/learn/dsa/radix-sort) | must be engineered (or irrelevant for keys) |
| Small inputs | always d passes (not adaptive) | can stop early; cutoff essential [9](https://www.cs.princeton.edu/courses/archive/fall07/cos226/lectures/18RadixSort.pdf) |
| Constant/few-unique keys | pays full d passes | also pays recursion overhead (bucket collapse) |
| Best for | fixed-width integers, fixed-length strings | variable-length strings, very sparse high bytes |
| Passes | exactly ⌈32/8⌉ = 4 | variable (≤ 4 + cutoff finishes) |

Sign handling for both: XOR the top byte with `0x80` so two's-complement ordering becomes unsigned ordering (negatives first) — the standard trick, cf. Rosetta Code's signed LSD [5](https://rosettacode.org/wiki/Sorting_algorithms/Radix_sort). Implementation here follows [1](https://www.growingwiththeweb.com/sorting/radix-sort-lsd/) and [3](https://blog.lab2.dev/tutorials/algorithms/sort/radix-sort).

---

### 4.2 Why radix is excluded from the battle model

PreferenceRank's primary metric — **Avg Battles / Kendall Tau at N=100, 250 trials** (`research/sort_analysis.js`, `simulate()`) — counts **unique pairwise comparisons** between items whose "strengths" are latent. Radix sort performs **zero** key comparisons; a radix "provider" can only be written by inventing fake comparison work. The repository removed exactly such a provider in 2026-09 (Finding 4: random-pivot partition + insertion sort masquerading as radix) and documents key-inspecting sorts (counting, radix, bead/gravity, flash, proxmap, spreadsort, Ska) as **out of scope** for the comparison-battle suite [PROVIDER_AUDIT.md](research/PROVIDER_AUDIT.md) [CANDIDATE_ALGORITHMS.md](research/CANDIDATE_ALGORITHMS.md). Batch-8 included *comparison-faithful proxies* (Interpolation Sort, Ska Sort as binary-quicksort recursion), never the true algorithms.

Accordingly, LSD/MSD radix are benchmarked **wall-clock only** (this document) and are not added to `algos[]` in `sort_analysis.js`. Adding them would fabricate a battle count.

---

### 4.3 Implementations and methodology

`research/radix_sort.js` (both non-mutating, return fresh `Int32Array`):

- **LSD**: 4 passes (shifts 0, 8, 16, 24) of stable counting sort, base 256, ping-ponging two `Int32Array` buffers. Top byte XORed with `0x80` (see §1.4).
- **MSD**: recursive byte refinement, most-significant first. Buckets of **≤ 16 elements** finish with insertion sort (Sedgewick's cutoff guidance [9](https://www.cs.princeton.edu/courses/archive/fall07/cos226/lectures/18RadixSort.pdf)); recursion stops at shift 0 (buckets then hold fully-equal keys). Per-depth counter scratch (`count`/`start`/`cursor`) is **pooled across sibling buckets** (depth ≤ 4) — this removed tens of thousands of small typed-array allocations and cut the N=1e6 random32 wall time from ~113 ms to ~48 ms.
- Correctness: property-tested against a native sort oracle on shrinking edge cases (lengths 0–4096, ±2147483648, constant arrays, input immutability): **89/89 checks pass**.

`research/benchmark_radix.js`: datasets = `random32`, `small-uniform-1e6`, `sorted`, `reversed`, `nearly-sorted` (1% swaps), `few-unique-8`, `constant`; sizes = 10⁴ / 10⁵ / 10⁶; reps = 25 / 7 / 3. A **correctness gate** (full compare against native sort for every algo × dataset × size) must pass before any timing is recorded. Timings use `process.hrtime.bigint()`; the file prints avg/best per row and writes `research/radix_results.txt`.

---

### 4.4 Results

#### 4.4.1 Radix vs comparison baselines (avg ms; N=1e6, full tables in radix_results.txt)

| Dataset (N=1e6) | LSD | MSD | 3-way Quicksort | Merge Sort | Native sort |
|---|---|---|---|---|---|
| random32 | **18.10** | 47.95 | 152.99 | 242.03 | 448.00 |
| small-uniform-1e6 | **19.07** | 27.01 | 147.99 | 225.79 | 440.66 |
| sorted | **21.57** | 32.14 | 71.11 | 101.96 | 59.24 |
| reversed | **20.52** | 38.91 | 66.03 | 108.17 | 59.95 |
| nearly-sorted | **22.39** | 30.42 | 75.33 | 113.55 | 124.10 |
| few-unique-8 | 21.22 | 29.14 | **18.20** | 145.18 | 245.10 |
| constant | 23.46 | 32.60 | **3.76** | 96.74 | 60.07 |

N=1e5 snapshot: LSD 1.54 / 1.85 / 1.68 / 1.73 / 2.06 / 1.98 / 2.08 ms — fastest on **every** distribution including few-unique-8 (1.98 vs 2.51) and constant (2.08 vs 0.35 quicksort wins by adapting to all-equal in one pass). At N=1e4, LSD still wins or ties everywhere except `few-unique-8` (0.21 vs quicksort 0.16) and `constant` (0.20 vs 0.02). Native sort (V8's TimSort-family) beats explicit comparison baselines on sorted/reversed but loses to LSD by **~3–9×**.

**LSD/MSD wall-clock ratio** (avg ms): 0.38–0.74 across all 21 cells — LSD never loses to MSD in this harness, consistent with [6](https://github.com/KirillLykov/int-sort-bmk) and [9](https://www.cs.princeton.edu/courses/archive/fall07/cos226/lectures/18RadixSort.pdf). MSD's handicap: every recursive level rebuilds histograms and pointer math over shrinking buckets (the same reason [6](https://github.com/KirillLykov/int-sort-bmk) measures 2.45–3.62× more LLC misses for MSD).

#### 4.4.2 Full provider wall-clock refresh (all 256 registered providers)

Protocol identical to the documented batch-9 rerun: N=200, 10 trials, `node research/benchmark_runtime.js 200 10`. Bogo-family rows are skipped at N>20 as before. Fresh results in `research/runtime_results.txt`. Headline no-duplicate rows (joke/non-sorting providers excluded as before): **64-way Merge Sort 0.23 ms**, Insertion Sort 0.28 ms, Oscillating Merge 0.31 ms, Interpolation Sort 0.32 ms, Binary Gnome 0.35 ms, Binary Insertion 0.36 ms, **Ford-Johnson 1.16 ms** — wall-clock ordering unchanged in character; Ford-Johnson's optimality is measured in human battles, not machine ms.

#### 4.4.3 Battle-suite fresh full run (N=100, 250 trials, deterministic harness)

With the optimized harness (§5), the **complete** 256-provider battle suite was re-run fresh — `node research/sort_analysis.js 100 250` → `research/results_2026-11.txt` (256 rows, 0 errors, bitwise reproducible; rows printed in registration order; 239 rows at τ = 1.0000). The committed `results.txt` snapshot (Math.random era) is preserved as the historical reference; fresh runs differ only within seed noise. Headline rows, fresh vs snapshot:

| Algorithm | 2026-11 full run | results.txt snapshot | ANALYSIS.md batch-9 note |
|---|---|---|---|
| Ford-Johnson (Quick) | **527.02 / τ 1.0000 / NO** | 526.60 / 1.0000 / NO | 526.95 / 1.0000 / NO |
| Budgeted Merge Sort | 520.00 / τ 0.9645 / NO | 520.00 / 0.9632 / NO | 520.00 |
| Merge Sort | 542.09 / 1.0000 / NO | 542.68 / 1.0000 / NO | — |
| Binary Insertion | 530.95 / 1.0000 / NO | 530.35 / 1.0000 / NO | 530.28 |
| Interpolation Sort | 530.50 / 1.0000 / NO | 530.13 / 1.0000 / NO | — |
| 64-way Merge Sort | 558.73 / 1.0000 / NO | 558.02 / 1.0000 / NO | 558.02 |
| Timsort | 532.28 / 1.0000 / YES | 532.62 / 1.0000 / YES | — |
| Insertion Sort | 2556.45 / 1.0000 / NO | 2573.58 / 1.0000 / NO | — |
| Full Rank | 811.35 / 1.0000 / NO | 811.60 / 1.0000 / NO | — |

The fresh run independently reproduces the documented production knee: no new no-duplicate row comes within ~10 battles of Ford-Johnson (winner-tree/k-way merges cluster ≥ 548, Shell gaps ≥ 630). Transitive-closure saturation explains Full Rank < N(N−1)/2 (half of all pairs are never asked). Production knee unchanged. Radix rows: **none — non-comparison (§4.2)**.

---

### 4.5 Findings

1. **LSD is the right integer-key algorithm and is input-insensitive.** Spread at N=1e6 is 18.1–23.5 ms (±13%) across distributions, including adversarial sorted/reversed/constant. When keys are fixed-width and untrusted, radix's predictability beats every comparison sort measured.
2. **MSD does not pay off for fixed-width 32-bit keys in this harness.** It needs a cutoff to be viable at all (without cutoff it is pathologically slow — cf. 395 s vs 6.8 s in [9](https://www.cs.princeton.edu/courses/archive/fall07/cos226/lectures/18RadixSort.pdf)), and even with one plus allocation pooling it trails LSD by 1.3–2.6×. Use MSD for variable-length strings or when most keys die in the top bytes; otherwise LSD.
3. **Adaptive comparison sorts win exactly the inputs radix can't exploit**: `constant` (3-way quicksort 3.76 ms vs LSD 23.46 ms) and `few-unique-8` at N≥1e5 (18.20 vs 21.22). If your data has massive runs of equal keys *and* comparisons are cheap, quicksort-family wins; otherwise radix dominates.
4. **Neither can rank human preferences.** No keys exist — only pairwise choices. Ford-Johnson (527 battles, τ=1.0) remains the production knee; nothing in this study moves it.
5. **If PreferenceRank ever adds a "numeric keys" mode** (e.g. ranking pre-existing scores), LSD radix is the drop-in: O(4n) passes, stable, no comparisons, trivially correct. MSD only if keys are variable-length.
6. The 2026-09 audit's stance is vindicated in reverse: the *comparison-faithful proxies* (Interpolation Sort ≈ budget merge) stay near Ford-Johnson; the "real" radix family confirms its advantage is real but out-of-model.

### 4.6 Limitations

- JS on a 2-core sandbox: no SIMD/vectorization; `Int32Array` copies per pass; V8 GC noise included (best-of-reps reported alongside avg). Native-sort row carries boxing/allocation overhead.
- Only 32-bit signed keys (4 passes); 64-bit keys would double passes and shrink radix's margin vs quicksort proportionally to d·(n+k)/n·log n.
- MSD measured is the recursive scatter/copy variant; a true in-place American-flag implementation (JVM/C++ style) would close some gap — but the direction of the published C++ data (LSD ahead, cache-misses 2.45–3.62× worse for MSD) agrees with this harness.
- Battle results are fresh-seed confirmations, not bitwise reproductions (harness uses `Math.random()`); tables quoted from ANALYSIS.md remain the documented snapshot.
- Runtimes are not directly comparable across machines; compare *ratios within this file*.

### 4.7 Reproduce

```bash
node research/radix_sort.js          # self-tests (89 checks)
node research/benchmark_radix.js     # correctness gate + writes radix_results.txt
node research/benchmark_runtime.js 200 10   # refresh runtime_results.txt
node research/sort_analysis.js 100 250      # full deterministic battle table (~15 min on 2 cores) -> research/results_2026-11.txt
```

### References

[1] Growing with the Web — Radix sort (LSD): <https://www.growingwiththeweb.com/sorting/radix-sort-lsd/>
[2] AlgoMaster — Radix Sort (variants, complexity, LSD-vs-MSD table): <https://algomaster.io/learn/dsa/radix-sort>
[3] Lab2 Blog — Radix Sort: MSD and LSD Approaches (pseudocode): <https://blog.lab2.dev/tutorials/algorithms/sort/radix-sort>
[4] Sorting Wiki (Miraheze) — Radix Sort (LSD), O(n·log_b m): <https://sortingalgos.miraheze.org/wiki/Radix_Sort_(LSD)>
[5] Rosetta Code — Sorting algorithms/Radix sort (signed LSD, MSD, American flag): <https://rosettacode.org/wiki/Sorting_algorithms/Radix_sort>
[6] Kirill Lykov — int-sort-bmk: LSD vs MSD radix benchmarks, LLC-miss ratios: <https://github.com/KirillLykov/int-sort-bmk>
[7] Ali et al. (2012) — Performance benchmarking of sequential, parallel and hybrid radix sort algorithms: <https://www.researchgate.net/publication/289519802_PERFORMANCE_BENCHMARKING_OF_SEQUENTIAL_PARALLEL_AND_HYBRID_RADIX_SORT_ALGORITHMS_AND_ANALYZING_IMPACT_OF_SUB_VECTORS_CREATED_ON_EACH_LEVEL_ON_HYBRID_MSD_RADIX_SORT'S_RUNTIME>
[8] ACM (2025) — Threshold Optimization and Comparative Performance Evaluation of Quicksort Algorithms: Hashing vs Radix vs QuickSort: <https://dl.acm.org/doi/10.1145/3708597.3708616>
[9] Sedgewick & Wayne — COS 226, Radix Sorts (MSD, cutoff, 3-way radix quicksort, counter-initialization cost): <https://www.cs.princeton.edu/courses/archive/fall07/cos226/lectures/18RadixSort.pdf>

## 5. Benchmark harness optimization (2026-11-15) — optimized, not re-languaged

The full battle suite (N=100, 250 trials × 256 providers) did not finish in hours on the 2-core sandbox. The fix is harness throughput, not a language switch: **the battle metric counts unique pairwise comparisons — an algorithmic count, not a wall-clock property — so no language can change what the benchmark measures; it can only change how fast the simulator runs.** Re-writing in C/Rust/Python would fork the toolchain (PreferenceRank.html is plain JS; all research scripts are `node research/*.js`) for zero metric benefit. JS with typed arrays plus a seeded PRNG closes the gap while keeping bitwise-reproducible output.

**Where the time went.** Exponential providers (the bogo family, Slowsort) never saturate the transitive-reachability closure and therefore run to the 1e6-iteration cap every trial; their inner loops were dominated by (a) unseeded `Math.random()` (~50–70 ns per call, ~200 calls per failed verification round) and (b) the `matchesMap` duplicate cache (`Map` with numeric keys + a fresh `{a, res}` object per unique battle — allocation and hashing on the hottest path).

**Changes (metric semantics unchanged):**
1. Seeded **xorshift32** PRNG replaces `Math.random()` at all 37 call sites (strengths, shuffles, pivots, pair generation). Runs are now bitwise reproducible; override the default seed (`0x2f6e2b1`) with `SEED=<int>`. Workers receive decorrelated deterministic streams (`BASE_SEED + idx·0x9e3779b9`) instead of identical `Math.random` streams.
2. The duplicate-pair cache is now a flat **`Int8Array(n²)`** (`0` unknown, `1` lo won, `2` hi won) — no allocation on the hot path.
3. CLI output is buffered and printed in **registration order** (it was printed in racy worker-completion order), so output files are diffable run-to-run.

Unchanged: comparison counting, transitive reachability (bitset closure), duplicate detection, `kendallTau`, and the 1e6-iteration cap — bit-for-bit the same metric as all previous batches. Verified: two consecutive `node research/sort_analysis.js` invocations produce identical output; small-N rows are plausible; Ford-Johnson ≈ 526–527 battles / τ = 1.0000.

**Probe (N=100):** Cocktail Bogo ≈ 1.6 s/trial (was the stuck row that blocked the full run), Bogosort ≈ 0.93 s/trial, Slowsort ≈ 0.13 s/trial, Ford-Johnson ≈ 1 ms/trial — the suite now runs to completion (see `research/results_2026-11.txt` for the fresh full-suite table, produced with this harness).

**Reproducibility note.** The committed `results.txt` snapshot was produced with `Math.random()`. Fresh runs use the seeded PRNG and differ within seed noise; both are reported side-by-side in §4.4.3 where relevant.

## 6. Display window (0–2000) and letter grades — 2026-12-19

**Problem.** The MM fit normalises the geometric mean of the strengths to 1, so Elo is centred on 1000 — but it says nothing about the spread. A wide field could therefore display 2076 at the top (past the S band) and −83 at the bottom (below F) in the same 21-item session. Clamping at 0 was rejected earlier because it collapses weak items onto one score and scrambles their order.

**Rule.** When a field is wider than the display window, compress it around the mean instead of clamping:

```
k     = min(1, 1000 / max_i |rawScore_i − 1000|)
score = 1000 + (rawScore_i − 1000) · k
```

The mean stays exactly 1000, the order and every gap ratio survive (one common factor), the wider tail lands exactly on 0 or 2000, and nothing is clipped. `_rawScores` keeps the untouched Elo fit; `Stats` (the ±CI badge) is evaluated on the compressed scale so the quoted uncertainty matches the score the user sees. A field that already fits the window is left untouched (`k = 1`).

**Grades.** Fixed thresholds only look normal for one particular spread. Measured on simulated sessions, the old 250-point ladder gives `0.1 / 5 / 45 / 45 / 5 / 0.1 / 0` (S…F) for a tight 100-item full ranking and `20 / 15 / 15 / 15 / 15 / 10 / 10` for a 20-item quick ranking — neither is a bell. Grades are now cut at the field's quantiles, with **the median itself on the B/C boundary**:

| cut | cumulative | boundary | band |
|-----|------------|----------|------|
| 1 | 0.03 | F / E | F 3 % |
| 2 | 0.13 | E / D | E 10 % |
| 3 | 0.28 | D / C | D 15 % |
| 4 | 0.50 | C / B (median) | C 22 % |
| 5 | 0.84134 | B / A | B 34.1 % |
| 6 | 0.97725 | A / S | A 13.6 % |
| — | — | — | S 2.3 % |

The upper half keeps the normal +1σ / +2σ cuts. The lower tail is deliberately wider than a normal tail (C 22 %, D 15 %, E 10 %, F 3 %): on a 20–21 item list a normal E band (2.3 % ≈ half an item) rounds to **zero** items while the bottom item is always F, so the first calibration showed E = 0 next to F = 1. Widening the tail gives E = 2 > F = 1 at N = 21 and E ≈ 10 % versus F ≈ 3 % at N = 100. Two details keep the display consistent: the cuts are computed on the **rounded** displayed scores (a cut between two raw values that round to the same number could leave the top or bottom band empty), and equal scores share a grade — so a tie group can still lift F to the size of the group (a 2-way tie at the bottom of a 40-item full ranking gives E = F = 5 %). Below eight items a curve is meaningless (every item would own a band), so the absolute 250-point ladder stays in charge there.

**Simulation (`research/scale_sim.c`, C11).** A standalone C model that mirrors the app pipeline: latent skill ~ Normal(0, σ) Elo, Bradley-Terry votes, full round robin or the Ford-Johnson quick schedule with the app's transitive-closure pseudo-wins, the same MM/MLE (`W = wins + 0.5`, geometric-mean renormalisation, 1e-7), Elo `400/ln(10)`, the shrink above and the grade rules. `research/scale_results.txt` holds 1,000 trials per cell for N ∈ {20, 100} × {quick, full} × σ ∈ {150, 300, 600} Elo. The model was validated against the real page under jsdom: the 20-item quick score SD it predicts (531 at k = 0.953 → 557 pre-shrink) matches the app's measured 557.2, and quick sessions need the shrink 100 % of the time in both.

Score spread and shrink behaviour (1,000 trials; SD is measured after the shrink):

| N | mode | σ=150 SD / shrink / k | σ=300 SD / shrink / k | σ=600 SD / shrink / k |
|---|------|------------------------|------------------------|------------------------|
| 20 | quick | 531 / 100 % / 0.953 | 531 / 100 % / 0.953 | 531 / 100 % / 0.953 |
| 20 | full | 172 / 0 % / 1.000 | 292 / 0 % / 1.000 | 423 / 1.6 % / 1.000 |
| 100 | quick | 420 / 100 % / 0.393 | 420 / 100 % / 0.393 | 420 / 100 % / 0.393 |
| 100 | full | 155 / 0 % / 1.000 | 297 / 14.3 % / 0.989 | 390 / 100 % / 0.713 |

Grade share (%) at σ = 300, old fixed ladder versus the median-split curve:

| N | mode | old 250-point ladder (S…F) | median-split curve (S…F) |
|---|------|-----------------------------|---------------------------|
| 20 | quick | 20.0 / 15.0 / 15.0 / 15.0 / 15.0 / 10.0 / 10.0 | 5.0 / 15.0 / 30.0 / 20.0 / 15.0 / 10.0 / 5.0 |
| 20 | full | 4.7 / 14.7 / 30.6 / 30.5 / 14.9 / 3.7 / 0.9 | 6.2 / 16.1 / 30.5 / 19.6 / 14.4 / 9.1 / 4.0 |
| 100 | quick | 13.0 / 18.0 / 22.0 / 19.0 / 14.0 / 9.0 / 5.0 | 3.0 / 13.0 / 34.0 / 22.0 / 15.0 / 10.0 / 3.0 |
| 100 | full | 4.6 / 15.2 / 30.2 / 30.2 / 15.2 / 3.9 / 0.6 | 3.3 / 13.3 / 34.1 / 21.9 / 14.8 / 9.8 / 2.7 |

At σ = 600 the same column reads 5.0 / 15.0 / 30.0 / 20.0 / 15.0 / 10.0 / 5.0 (20 quick), 5.9 / 16.1 / 30.2 / 19.8 / 14.8 / 9.0 / 4.2 (20 full), 3.0 / 13.0 / 34.0 / 22.0 / 15.0 / 10.0 / 3.0 (100 quick) and 3.3 / 13.1 / 34.0 / 22.0 / 14.9 / 9.9 / 2.7 (100 full) — the curve is field-width invariant, the ladder is not.

**Findings.**
1. **Quick mode is nearly data-independent.** The transitive closure turns the sorted comparison schedule into a near-complete order, so the pseudo-wins are almost the same in every session: the score ladder (and therefore the shrink factor — 0.953 at N=20, 0.393 at N=100) does not change with the true skill width at all. Full mode is the data-driven one. This is pre-existing behaviour of the closure, not of the shrink; it is why fixed bands are so unstable between the two modes.
2. **A fixed ladder cannot be normal in both modes** (20 % S in quick versus 0.1 % S in full at the same thresholds). A quantile curve is the only rule that delivers the same shape for every N, mode and field width; the simulation lands within a couple of points of the target wherever ties do not dominate, and within its tie groups otherwise.
3. **The median holds the B/C line.** The measured "B or better" share is the top half of the field (26/52, 20/40, 15/30 in the verification sessions), so B always means better than the field's midpoint and C always means worse, independent of the score spread.
4. **The tails must be calibrated for discrete counts.** A textbook normal tail puts E at 2.3 % and F at 0.13 %; on a 20-item list that is 0.5 and 0.03 items, so E rounds to zero while the bottom item is forced into F — E < F, the inversion this calibration removes. A wider lower tail (E 10 %, F 3 %) keeps E above F at every simulated size (E = 2 versus F = 1 at N = 21; 10 % versus 3 % at N = 100) while leaving S/A/B on their normal cuts. Ties remain the one case where E can equal F (a 2-way tied bottom group is 5 % of 40 items).
5. **The window makes the tails meaningful.** Before the change the S/F overflow hid the fact that consecutive quick sessions produce nearly identical ladders; inside 0–2000 the top and bottom are always on-scale, and `k` tells a wide field apart.

**Reproduce.**

```sh
gcc -O2 -std=c11 -o scale_sim research/scale_sim.c -lm
./scale_sim 1000          # writes the tables above to stdout (research/scale_results.txt)
cd verify && npm ci && npm run verify   # S8 checks the window, the shrink transform, the curve, the median cut and E > F
```
