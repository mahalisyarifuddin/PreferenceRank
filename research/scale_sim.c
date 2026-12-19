/* ------------------------------------------------------------------ *
 * PreferenceRank — scoring-scale simulation (C11)
 *
 * Mirrors the scoring pipeline of PreferenceRank.html so the 0..2000
 * shrink and the letter-grade boundaries can be studied offline:
 *
 *   - full mode : every pair asked once (round robin)
 *   - quick mode: Ford-Johnson merge-insertion schedule + the app's
 *                 "shadow transitive wins" (the reachability closure
 *                 feeds pseudo-wins and adjacency into the MLE)
 *   - scoring   : Bradley-Terry MM/MLE with W = wins + 0.5, geometric
 *                 mean normalisation, 1e-7 convergence
 *   - Elo       : score = 1000 + ln(strength) * 400/ln(10)
 *   - shrink    : fields wider than the 0..2000 window are compressed
 *                 around the mean 1000 (symmetric, mean preserving)
 *   - grades    : candidate letter boundaries are scored against the
 *                 normal-distribution target
 *
 * Votes are drawn from the Bradley-Terry model with normally distributed
 * latent skill, so the simulated scores are the best case a real session
 * can hit (the only noise is the model itself). Validated against the real
 * page under jsdom: see ANALYSIS.md §6 (mean quick-mode score SD 557.3
 * simulated vs 557.2 measured).
 *
 *   gcc -O2 -std=c11 -o /tmp/scale_sim research/scale_sim.c -lm
 *   /tmp/scale_sim [trials]
 * ------------------------------------------------------------------ */
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <math.h>
#include <stdint.h>

#ifndef M_PI
#define M_PI 3.14159265358979323846
#endif
#ifndef M_LN10
#define M_LN10 2.302585092994046
#endif

#define MAXN 128
#define MAXMATCH (MAXN * MAXN)
#define NSCH 11
#define WORDS ((MAXN + 63) / 64)

/* ------------------------------------------------------------------ *
 *  Seeded PRNG (mulberry32, same generator as verify/repro.mjs)       *
 * ------------------------------------------------------------------ */
static uint32_t rngState;
static void seed(uint32_t s) { rngState = s; }
static uint32_t rnd(void) {
	uint32_t a = (rngState += 0x6d2b79f5u);
	uint32_t t = a;
	t = (t ^ (t >> 15)) * (t | 1u);
	t ^= t + (t ^ (t >> 7)) * (t | 61u);
	return t ^ (t >> 14);
}
static double runif(void) { return (rnd() >> 8) * (1.0 / 16777216.0); }
static double gauss(void) {
	double u1 = runif(), u2 = runif();
	if (u1 <= 0) u1 = 1e-12;
	return sqrt(-2.0 * log(u1)) * cos(2.0 * M_PI * u2);
}

/* ------------------------------------------------------------------ *
 *  Session state                                                      *
 * ------------------------------------------------------------------ */
static int n;
static double skill[MAXN];               /* Bradley-Terry strength     */
static int m_a[MAXMATCH], m_b[MAXMATCH]; /* asked pairs                */
static double m_r[MAXMATCH];             /* 1 = a won, 0 = b won       */
static int nMatch;
static int fullMode;                     /* 1 = round robin            */

/* one vote; returns 1 when a wins */
static int play(int a, int b) {
	double p = skill[a] / (skill[a] + skill[b]);
	int aWins = runif() < p;
	m_a[nMatch] = a;
	m_b[nMatch] = b;
	m_r[nMatch] = aWins;
	nMatch++;
	return aWins;
}

/* Ford-Johnson merge-insertion, comparison-driven. Mirrors the
   QuickPairProvider schedule (binary insertion of Jacobsthal groups).
   The app additionally skips pairs already known transitively; those
   comparisons are supplied by the reachability closure in scoring, so
   the MLE sees the same data in expectation. */
static void fj_sort(int *list, int len) {
	if (len <= 1) return;
	int m = len >> 1;
	int win[MAXN], los[MAXN];
	for (int i = 0; i < m; i++) {
		int a = list[2 * i], b = list[2 * i + 1];
		int aWins = play(a, b);
		win[i] = aWins ? a : b;
		los[i] = aWins ? b : a;
	}
	/* winner -> losing partner of this level, keyed by item so the
	   association survives the recursion that sorts the winners */
	int loserOf[MAXN];
	for (int i = 0; i < m; i++) loserOf[win[i]] = los[i];

	fj_sort(win, m);

	int chain[MAXN], cLen = 0, pos[MAXN];
	for (int i = 0; i < n; i++) pos[i] = -1;
	/* chain = [loser of the smallest winner, sorted winners...] */
	chain[cLen++] = loserOf[win[0]];
	pos[loserOf[win[0]]] = 0;
	for (int i = 0; i < m; i++) {
		pos[win[i]] = cLen;
		chain[cLen++] = win[i];
	}
	/* Jacobsthal group boundaries 1, 3, 5, 11, 21, 43, ... */
	int prev = 1, cur = 3;
	while (prev < m) {
		int hi = cur < m ? cur : m;
		for (int k = hi; k > prev; k--) {
			int item = loserOf[win[k - 1]];
			int lo = 0, up = pos[win[k - 1]];
			while (lo < up) {
				int mid = (lo + up) >> 1;
				/* chain is ascending (worst first): beating the pivot
				   moves the insertion point to the right half */
				if (play(item, chain[mid])) lo = mid + 1;
				else up = mid;
			}
			for (int j = cLen; j > lo; j--) {
				chain[j] = chain[j - 1];
				pos[chain[j]] = j;
			}
			chain[lo] = item;
			pos[item] = lo;
			cLen++;
		}
		int next = cur + 2 * prev;
		prev = cur;
		cur = next;
	}
	if (len & 1) {
		int item = list[len - 1];
		int lo = 0, up = cLen;
		while (lo < up) {
			int mid = (lo + up) >> 1;
			if (play(item, chain[mid])) lo = mid + 1;
			else up = mid;
		}
		for (int j = cLen; j > lo; j--) {
			chain[j] = chain[j - 1];
			pos[chain[j]] = j;
		}
		chain[lo] = item;
		pos[item] = lo;
		cLen++;
	}
	memcpy(list, chain, (size_t)cLen * sizeof(int));
}

/* ------------------------------------------------------------------ *
 *  Scoring: transitive closure, MM/MLE, Elo, 0..2000 shrink           *
 * ------------------------------------------------------------------ */
static double scoreOut[MAXN];   /* final displayed score              */
static double rawOut[MAXN];     /* Elo before the shrink              */
static double shrinkK;          /* 1 = untouched, <1 = compressed     */

static void compute_scores(void) {
	static double wins[MAXN];
	static int adj[MAXN * MAXN];
	memset(wins, 0, sizeof(wins));
	memset(adj, 0, sizeof(adj));

	if (!fullMode) {
		/* reachability closure over decisive results (bitsets) */
		static uint64_t reach[MAXN][WORDS];
		memset(reach, 0, sizeof(reach));
		for (int k = 0; k < nMatch; k++) {
			if (m_r[k] == 1) reach[m_a[k]][m_b[k] >> 6] |= 1ull << (m_b[k] & 63);
			else if (m_r[k] == 0) reach[m_b[k]][m_a[k] >> 6] |= 1ull << (m_a[k] & 63);
		}
		for (int k = 0; k < n; k++) {
			int kw = k >> 6;
			uint64_t kmask = 1ull << (k & 63);
			for (int i = 0; i < n; i++) {
				if (!(reach[i][kw] & kmask)) continue;
				for (int w = 0; w < WORDS; w++) reach[i][w] |= reach[k][w];
			}
		}
		for (int i = 0; i < n; i++)
			for (int j = 0; j < n; j++)
				if (i != j && ((reach[i][j >> 6] >> (j & 63)) & 1ull)) {
					wins[i] += 1.0;
					adj[i * n + j] += 1;
					adj[j * n + i] += 1;
				}
	}

	/* explicit matches: all of full mode, only ties in quick mode */
	for (int k = 0; k < nMatch; k++) {
		if (fullMode || m_r[k] == 0.5) {
			wins[m_a[k]] += m_r[k];
			wins[m_b[k]] += 1.0 - m_r[k];
			adj[m_a[k] * n + m_b[k]] += 1;
			adj[m_b[k] * n + m_a[k]] += 1;
		}
	}

	static double s[MAXN], W[MAXN];
	for (int i = 0; i < n; i++) {
		W[i] = wins[i] + 0.5;
		double games = 1.0;
		for (int j = 0; j < n; j++) games += adj[i * n + j];
		s[i] = W[i] / games;
	}
	{
		double ls = 0;
		for (int i = 0; i < n; i++) ls += log(s[i]);
		double sc = exp(ls / n);
		for (int i = 0; i < n; i++) s[i] /= sc;
	}

	static double prevLog[MAXN], curLog[MAXN];
	for (int i = 0; i < n; i++) prevLog[i] = log(s[i]);

	for (int iter = 0; iter < 200; iter++) {
		double maxDelta = 0;
		for (int i = 0; i < n; i++) {
			double si = s[i];
			double denom = 1.0 / (si + 1.0) + 1e-12;
			int row = i * n;
			for (int j = 0; j < n; j++) {
				int c = adj[row + j];
				if (c) denom += c / (si + s[j]);
			}
			s[i] = W[i] / denom;
		}
		if ((iter & 15) == 15 || iter == 199) {
			double lsum = 0;
			for (int i = 0; i < n; i++) {
				double l = log(s[i]);
				curLog[i] = l;
				lsum += l;
			}
			double sc = lsum / n;
			double scale = exp(sc);
			for (int i = 0; i < n; i++) {
				s[i] /= scale;
				double d = fabs(curLog[i] - sc - prevLog[i]);
				if (d > maxDelta) maxDelta = d;
				prevLog[i] = curLog[i] - sc;
			}
			if (iter > 0 && maxDelta < 1e-7) break;
		}
	}

	const double K = 400.0 / M_LN10;
	double maxDev = 0;
	for (int i = 0; i < n; i++) {
		rawOut[i] = 1000.0 + log(s[i]) * K;
		double dev = fabs(rawOut[i] - 1000.0);
		if (dev > maxDev) maxDev = dev;
	}
	/* symmetric shrink around 1000: the wider side lands on 0 or 2000,
	   the mean stays 1000, every difference is compressed equally */
	shrinkK = maxDev > 1000.0 ? 1000.0 / maxDev : 1.0;
	for (int i = 0; i < n; i++) scoreOut[i] = 1000.0 + (rawOut[i] - 1000.0) * shrinkK;
}

/* ------------------------------------------------------------------ *
 *  Grading schemes                                                    *
 * ------------------------------------------------------------------ */
/* grade index 0 = F ... 6 = S */
static int gradeFixed(double score, const double *cuts) {
	int g = 0;
	for (int i = 0; i < 6; i++) if (score >= cuts[i]) g = i + 1;
	return g;
}

static double inverseNormal(double p) {
	/* Acklam's rational approximation, |error| < 4.5e-4 */
	static const double a[] = { -3.969683028665376e+01, 2.209460984245205e+02,
		-2.759285104469687e+02, 1.383577518672690e+02,
		-3.066479806614716e+01, 2.506628277459239e+00 };
	static const double b[] = { -5.447609879822406e+01, 1.615858368580409e+02,
		-1.556989798598866e+02, 6.680131188771972e+01,
		-1.328068155288572e+01 };
	static const double c[] = { -7.784894002430293e-03, -3.223964580411365e-01,
		-2.400758277161838e+00, -2.549732539343734e+00,
		4.374664141464968e+00, 2.938163982698783e+00 };
	static const double d[] = { 7.784695709041462e-03, 3.224671290700398e-01,
		2.445134137142996e+00, 3.754408661907416e+00 };
	const double plow = 0.02425;
	if (p <= 0) return -9;
	if (p >= 1) return 9;
	if (p < plow) {
		double q = sqrt(-2 * log(p));
		return (((((c[0]*q+c[1])*q+c[2])*q+c[3])*q+c[4])*q+c[5]) /
		       ((((d[0]*q+d[1])*q+d[2])*q+d[3])*q+1);
	}
	if (p > 1 - plow) {
		double q = sqrt(-2 * log(1 - p));
		return -(((((c[0]*q+c[1])*q+c[2])*q+c[3])*q+c[4])*q+c[5]) /
		        ((((d[0]*q+d[1])*q+d[2])*q+d[3])*q+1);
	}
	double q = p - 0.5, r = q * q;
	return (((((a[0]*r+a[1])*r+a[2])*r+a[3])*r+a[4])*r+a[5])*q /
	       (((((b[0]*r+b[1])*r+b[2])*r+b[3])*r+b[4])*r+1);
}

/* rank-percentile grading: the k-th of N gets the band of its normal
   quantile (rank-based "grading on a curve") */
static int gradeRank(int rank, int count, const double *zCuts) {
	double z = inverseNormal((rank - 0.5) / count);
	int g = 0;
	for (int i = 0; i < 6; i++) if (z >= zCuts[i]) g = i + 1;
	return g;
}

/* curve grading: cut points are the field quantiles of the normal
   distribution, so the grade histogram is the normal histogram whatever
   the shape of the score distribution */
static int cmpDouble(const void *a, const void *b) {
	double x = *(const double *)a, y = *(const double *)b;
	return (x > y) - (x < y);
}

static void curveCuts(const double *scores, int count, const double *p, double *cuts) {
	double sorted[MAXN];
	for (int i = 0; i < count; i++) sorted[i] = round(scores[i]);

	qsort(sorted, (size_t)count, sizeof(double), cmpDouble);
	for (int i = 0; i < 6; i++) {
		double x = p[i] * (count - 1);
		int lo = (int)floor(x);
		double f = x - lo;
		cuts[i] = lo + 1 < count ? sorted[lo] * (1 - f) + sorted[lo + 1] * f : sorted[count - 1];
	}
}

/* ------------------------------------------------------------------ *
 *  Reporting                                                          *
 * ------------------------------------------------------------------ */
static const char *schemeName[NSCH] = {
	"fixed 250 (current)",
	"fixed 200 band",
	"fixed 225 band",
	"fixed 175 band",
	"adaptive z 2.0/1.2/0.4",
	"adaptive z 1.6/0.9/0.35",
	"curve normal 2.0/1.2/0.4",
	"curve normal 1.75/1.0/0.35",
	"curve normal 1.6/0.9/0.35",
	"curve median 3/10/15/22",
	"rank normal 1.75/1.0/0.35"
};

/* candidate boundaries; cuts[0] = F/E ... cuts[5] = A/S (ascending) */
static const double cutsCurrent[6] = { 250, 500, 750, 1000, 1250, 1500 };
static const double cutsBand200[6] = { 400, 600, 800, 1000, 1200, 1400 };
static const double cutsBand225[6] = { 325, 550, 775, 1000, 1225, 1450 };
static const double cutsBand175[6] = { 475, 650, 825, 1000, 1175, 1350 };
/* symmetric z bands: 2.3 / 9.2 / 23 / 31 / 23 / 9.2 / 2.3 % */
static const double zNormal[6] = { -2.0, -1.2, -0.4, 0.4, 1.2, 2.0 };
/* symmetric z bands: 4 / 12 / 20 / 26 / 20 / 12 / 4 % */
static const double zWide[6] = { -1.75, -1.0, -0.35, 0.35, 1.0, 1.75 };
/* symmetric z bands: 5.5 / 13 / 21 / 26 / 21 / 13 / 5.5 % */
static const double zMedium[6] = { -1.6, -0.9, -0.35, 0.35, 0.9, 1.6 };
/* cumulative probabilities Φ(z) for the three curve schemes */
static const double pNormal[6] = { 0.02275, 0.11507, 0.34458, 0.65542, 0.88493, 0.97725 };
static const double pWide[6] = { 0.04006, 0.15866, 0.36317, 0.63683, 0.84134, 0.95994 };
static const double pMedium[6] = { 0.05480, 0.18406, 0.36317, 0.63683, 0.81594, 0.94520 };
/* median split, recalibrated for discrete counts: the median is the B/C
   boundary and the lower tail is widened so E always outnumbers F —
   F 3 %, E 10 %, D 15 %, C 22 %, B 34.1 %, A 13.6 %, S 2.3 % */
static const double pMedian[6] = { 0.03, 0.13, 0.28, 0.5, 0.84134, 0.97725 };

typedef struct {
	long long count[7];
	long long total;
} Hist;

typedef struct {
	Hist hist[NSCH];
	long long trials;
	double sumSd, sumMin, sumMax, sumK;
	long long shrunk;
	double minAll, maxAll;
	double sumMatches;
} Stats;

static double histPct(const Hist *h, int g) { return h->total ? 100.0 * h->count[g] / h->total : 0; }

static void addZ(double sc, double mean, double sd, double *hist, const double *z) {
	double zz = (sc - mean) / (sd > 1e-9 ? sd : 1e-9);
	int g = 0;
	for (int i = 0; i < 6; i++) if (zz >= z[i]) g = i + 1;
	hist[g]++;
}

int main(int argc, char **argv) {
	int trials = argc > 1 ? atoi(argv[1]) : 2000;
	const int sizes[2] = { 20, 100 };
	const double widths[3] = { 150, 300, 600 }; /* latent skill sd in Elo */
	static Stats st[2][2][3];

	for (int si = 0; si < 2; si++)
		for (int mi = 0; mi < 2; mi++)
			for (int wi = 0; wi < 3; wi++) {
				n = sizes[si];
				fullMode = mi;
				Stats *S = &st[si][mi][wi];
				S->minAll = 1e9;
				S->maxAll = -1e9;
				seed(12345u + (uint32_t)(si * 1000 + mi * 100 + wi));
				for (int t = 0; t < trials; t++) {
					for (int i = 0; i < n; i++)
						skill[i] = pow(10.0, widths[wi] * gauss() / 400.0);
					nMatch = 0;
					if (!fullMode) {
						int list[MAXN];
						for (int i = 0; i < n; i++) list[i] = i;
						fj_sort(list, n);
					} else {
						for (int i = 0; i < n; i++)
							for (int j = i + 1; j < n; j++) play(i, j);
					}
					compute_scores();

					double mean = 0, sd = 0, mn = 1e9, mx = -1e9;
					for (int i = 0; i < n; i++) {
						mean += scoreOut[i];
						if (scoreOut[i] < mn) mn = scoreOut[i];
						if (scoreOut[i] > mx) mx = scoreOut[i];
					}
					mean /= n;
					for (int i = 0; i < n; i++) {
						double d = scoreOut[i] - mean;
						sd += d * d;
					}
					sd = sqrt(sd / n);
					S->sumSd += sd;
					S->sumMin += mn;
					S->sumMax += mx;
					S->sumK += shrinkK;
					S->sumMatches += nMatch;
					if (shrinkK < 1) S->shrunk++;
					if (mn < S->minAll) S->minAll = mn;
					if (mx > S->maxAll) S->maxAll = mx;

					/* rank order (descending score) for rank grading */
					int order[MAXN], rankOf[MAXN];
					for (int i = 0; i < n; i++) order[i] = i;
					for (int a = 1; a < n; a++) {
						int v = order[a], b = a - 1;
						while (b >= 0 && scoreOut[order[b]] < scoreOut[v]) { order[b + 1] = order[b]; b--; }
						order[b + 1] = v;
					}
					for (int r = 0; r < n; r++) rankOf[order[r]] = r + 1;

					double curveNV[6], curveWide[6], curveMedium[6], curveMedian[6];
					curveCuts(scoreOut, n, pNormal, curveNV);
					curveCuts(scoreOut, n, pWide, curveWide);
					curveCuts(scoreOut, n, pMedium, curveMedium);
					curveCuts(scoreOut, n, pMedian, curveMedian);
					double tmp[7];
					for (int i = 0; i < n; i++) {
						double sc = round(scoreOut[i]);
						S->hist[0].count[gradeFixed(sc, cutsCurrent)]++;
						S->hist[1].count[gradeFixed(sc, cutsBand200)]++;
						S->hist[2].count[gradeFixed(sc, cutsBand225)]++;
						S->hist[3].count[gradeFixed(sc, cutsBand175)]++;
						memset(tmp, 0, sizeof(tmp));
						addZ(sc, mean, sd, tmp, zNormal);
						for (int g = 0; g < 7; g++) S->hist[4].count[g] += (long long)tmp[g];
						memset(tmp, 0, sizeof(tmp));
						addZ(sc, mean, sd, tmp, zMedium);
						for (int g = 0; g < 7; g++) S->hist[5].count[g] += (long long)tmp[g];
						S->hist[6].count[gradeFixed(sc, curveNV)]++;
						S->hist[7].count[gradeFixed(sc, curveWide)]++;
						S->hist[8].count[gradeFixed(sc, curveMedium)]++;
						S->hist[9].count[gradeFixed(sc, curveMedian)]++;
						S->hist[10].count[gradeRank(rankOf[i], n, zWide)]++;
						for (int s = 0; s < NSCH; s++) S->hist[s].total++;
					}
					S->trials++;
				}
			}

	printf("PreferenceRank scale simulation (C, gcc) — %d trials per configuration\n", trials);
	printf("latent skill ~ Normal(0, sigma) Elo; Bradley-Terry votes; MM/MLE; Elo = 400/ln(10)\n");
	printf("quick = Ford-Johnson schedule + transitive closure (app semantics)\n\n");

	for (int wi = 0; wi < 3; wi++) {
		printf("=== sigma = %.0f Elo ===========================================\n", widths[wi]);
		printf("%-4s %-6s %8s %8s %8s %8s %8s %8s %6s %8s\n",
		       "N", "mode", "avgSD", "avgMin", "avgMax", "worstMin", "worstMax", "shrunk%", "avgK", "matches");
		for (int si = 0; si < 2; si++)
			for (int mi = 0; mi < 2; mi++) {
				Stats *S = &st[si][mi][wi];
				printf("%-4d %-6s %8.1f %8.1f %8.1f %8.1f %8.1f %8.1f %6.3f %8.1f\n",
				       sizes[si], mi ? "full" : "quick", S->sumSd / S->trials,
				       S->sumMin / S->trials, S->sumMax / S->trials,
				       S->minAll, S->maxAll, 100.0 * S->shrunk / S->trials,
				       S->sumK / S->trials, S->sumMatches / S->trials);
			}
		printf("\n");
	}

	printf("=== grade share %% (columns S A B C D E F) ======================\n");
	for (int wi = 0; wi < 3; wi++) {
		printf("\n--- sigma = %.0f ---\n", widths[wi]);
		for (int si = 0; si < 2; si++)
			for (int mi = 0; mi < 2; mi++) {
				Stats *S = &st[si][mi][wi];
				printf("N=%d %s\n", sizes[si], mi ? "full" : "quick");
				for (int s = 0; s < NSCH; s++) {
					Hist *h = &S->hist[s];
					printf("  %-28s", schemeName[s]);
					for (int g = 6; g >= 0; g--) printf(" %5.1f", histPct(h, g));
					printf("\n");
				}
			}
	}
	return 0;
}
