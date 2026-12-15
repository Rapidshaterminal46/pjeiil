param(
    [int]$StartSeed = 1,
    [int]$EndSeed = 20,
    [string]$ApiBase = "http://localhost:3000/api/v1"
)

$ErrorActionPreference = "Stop"

# ============================================================
# PATHS
# ============================================================

$BasePayloadPath = Join-Path $PSScriptRoot "seed-base.json"

$JsonResultsPath = Join-Path `
    $PSScriptRoot `
    "seed-sweep-results.json"

$CsvResultsPath = Join-Path `
    $PSScriptRoot `
    "seed-sweep-results.csv"

$GoldenSeedPath = Join-Path `
    $PSScriptRoot `
    "golden-seed.json"

$GeneratorPath = Join-Path `
    $PSScriptRoot `
    ".seed-population-generator.js"

# ============================================================
# POLLING
# ============================================================

$PollSeconds = 2
$MaxPollAttempts = 900

# ============================================================
# EXACT FRONTEND POPULATION GENERATOR
#
# This mirrors:
# apps/web/src/features/experiments/utils.ts
#
# IMPORTANT:
#
# Family order matches the configuration that produced
# the original seed 4252 population:
#
# MOMENTUM
# BREAKOUT
# VOLATILITY
# MEAN_REVERSION
#
# Option order:
#
# BULL_CALL_SPREAD
# BEAR_PUT_SPREAD
# ============================================================

$GeneratorCode = @'
const seed = Number(process.argv[2]);
const populationSize = Number(process.argv[3]);
const symbol = process.argv[4] || "SPY";

const strategyFamilies = [
  "MOMENTUM",
  "BREAKOUT",
  "VOLATILITY",
  "MEAN_REVERSION"
];

const optionStructures = [
  "BULL_CALL_SPREAD",
  "BEAR_PUT_SPREAD"
];

const maximumCandidateAttempts = 128;

class SeededRandom {
  constructor(seed) {
    this.state = seed >>> 0 || 1;
  }

  next() {
    let value = this.state;

    value ^= value << 13;
    value ^= value >>> 17;
    value ^= value << 5;

    this.state = value >>> 0;

    return this.state / 0x100000000;
  }

  integer(minimum, maximum) {
    return (
      minimum +
      Math.floor(
        this.next() *
          (maximum - minimum + 1)
      )
    );
  }

  decimal(minimum, maximum, precision = 2) {
    const scale = 10 ** precision;

    return (
      Math.round(
        (
          minimum +
          this.next() *
            (maximum - minimum)
        ) *
          scale
      ) / scale
    );
  }
}

const toFamily = (family) => {
  if (family === "MEAN_REVERSION") {
    return "mean_reversion";
  }

  if (family === "BREAKOUT") {
    return "breakout";
  }

  if (family === "VOLATILITY") {
    return "volatility_expansion";
  }

  return "momentum";
};

const toOptionStructure = (structure) => {
  if (structure === "LONG_PUT") {
    return "long_put";
  }

  if (structure === "BULL_CALL_SPREAD") {
    return "bull_call_spread";
  }

  if (structure === "BEAR_PUT_SPREAD") {
    return "bear_put_spread";
  }

  return "long_call";
};

const optionDirection = (structure) => {
  if (
    structure === "long_put" ||
    structure === "bear_put_spread"
  ) {
    return "bearish";
  }

  return "bullish";
};

const canonicalize = (value) => {
  if (
    value === null ||
    typeof value !== "object"
  ) {
    return JSON.stringify(value);
  }

  if (Array.isArray(value)) {
    return (
      "[" +
      value.map(canonicalize).join(",") +
      "]"
    );
  }

  return (
    "{" +
    Object.entries(value)
      .sort(([left], [right]) =>
        left.localeCompare(right)
      )
      .map(
        ([key, item]) =>
          `${JSON.stringify(key)}:${canonicalize(item)}`
      )
      .join(",") +
    "}"
  );
};

const createCandidate = (random) => {
  const family = toFamily(
    strategyFamilies[
      random.integer(
        0,
        strategyFamilies.length - 1
      )
    ] || "MOMENTUM"
  );

  const option = toOptionStructure(
    optionStructures[
      random.integer(
        0,
        optionStructures.length - 1
      )
    ] || "BULL_CALL_SPREAD"
  );

  const isMeanReversion =
    family === "mean_reversion";

  const isBreakout =
    family === "breakout";

  const isMomentum =
    family === "momentum";

  const isVolatilityExpansion =
    family === "volatility_expansion";

  const rsiMin = isMeanReversion
    ? random.integer(25, 40)
    : random.integer(30, 55);

  const rsiMax = isMeanReversion
    ? random.integer(60, 75)
    : random.integer(
        rsiMin + 10,
        Math.min(
          85,
          rsiMin + 35
        )
      );

  const fastPeriod =
    random.integer(5, 40);

  const slowPeriod =
    random.integer(
      fastPeriod + 15,
      Math.min(
        180,
        fastPeriod + 100
      )
    );

  const minDte =
    random.integer(7, 60);

  const maxDte =
    random.integer(
      minDte + 7,
      Math.min(
        365,
        minDte + 120
      )
    );

  return {
    schemaVersion: 1,

    underlying: symbol,

    thesis: {
      family,
      direction: optionDirection(option)
    },

    regime: {
      trend: "any",
      volatility: "any"
    },

    entry: {
      rsi: {
        enabled:
          isMeanReversion ||
          (
            !isVolatilityExpansion &&
            random.next() > 0.6
          ),

        period:
          random.integer(5, 40),

        min:
          rsiMin,

        max:
          rsiMax
      },

      movingAverage: {
        enabled:
          !isMeanReversion &&
          random.next() > 0.35,

        type:
          "ema",

        fastPeriod,

        slowPeriod
      },

      momentum: {
        enabled:
          isMomentum ||
          (
            isBreakout &&
            random.next() > 0.55
          ),

        lookback:
          random.integer(5, 100),

        minimumReturnPct:
          random.decimal(
            0.1,
            2,
            2
          )
      },

      breakout: {
        enabled:
          isBreakout,

        lookback:
          random.integer(5, 100)
      },

      volume: {
        enabled:
          random.next() > 0.5,

        lookback:
          random.integer(5, 80),

        minimumMultiplier:
          random.decimal(
            0.7,
            1.6,
            2
          )
      },

      volatility: {
        atrPeriod:
          random.integer(5, 40),

        ...(isVolatilityExpansion
          ? {
              minimumAtrPct:
                random.decimal(
                  0.5,
                  2,
                  2
                )
            }
          : {})
      }
    },

    option: {
      structure:
        option,

      minDte,

      maxDte,

      targetDelta:
        random.decimal(
          0.2,
          0.8,
          2
        ),

      maxBidAskSpreadPct:
        random.decimal(
          0.5,
          5,
          2
        )
    },

    risk: {
      maxCapitalPct:
        random.decimal(
          1,
          5,
          2
        ),

      maxLossPct:
        random.decimal(
          0.5,
          5,
          2
        ),

      stopLossPct:
        random.decimal(
          5,
          40,
          2
        ),

      takeProfitPct:
        random.decimal(
          10,
          100,
          2
        ),

      maxOpenPositions:
        random.integer(1, 5)
    },

    exit: {
      maxHoldingDays:
        random.integer(5, 60),

      exitDte:
        random.integer(1, 6)
    }
  };
};

const createInitialPopulation = () => {
  if (populationSize < 1) {
    throw new Error(
      "Population size must be positive."
    );
  }

  const random =
    new SeededRandom(seed);

  const population = [];

  const identities =
    new Set();

  for (
    let index = 0;
    index < populationSize;
    index += 1
  ) {
    let candidate;

    for (
      let attempt = 0;
      attempt < maximumCandidateAttempts;
      attempt += 1
    ) {
      const nextCandidate =
        createCandidate(random);

      const identity =
        canonicalize(nextCandidate);

      if (!identities.has(identity)) {
        candidate =
          nextCandidate;

        identities.add(identity);

        break;
      }
    }

    if (candidate === undefined) {
      throw new Error(
        "Unable to create a unique deterministic initial population."
      );
    }

    population.push(candidate);
  }

  return population;
};

const result =
  createInitialPopulation();

process.stdout.write(
  JSON.stringify(result)
);
'@

# ============================================================
# CREATE TEMP GENERATOR
# ============================================================

Set-Content `
    -Path $GeneratorPath `
    -Value $GeneratorCode `
    -Encoding UTF8

# ============================================================
# HTTP
# ============================================================

function Invoke-SpeciesRequest {
    param(
        [Parameter(Mandatory = $true)]
        [string]$Method,

        [Parameter(Mandatory = $true)]
        [string]$Uri,

        [object]$Body = $null
    )

    if ($null -eq $Body) {
        return Invoke-RestMethod `
            -Method $Method `
            -Uri $Uri
    }

    $JsonBody = $Body |
        ConvertTo-Json `
            -Depth 100 `
            -Compress

    return Invoke-RestMethod `
        -Method $Method `
        -Uri $Uri `
        -ContentType "application/json" `
        -Body $JsonBody
}

# ============================================================
# GENERATE INITIAL POPULATION
# ============================================================

function Get-InitialPopulation {
    param(
        [Parameter(Mandatory = $true)]
        [int]$Seed,

        [Parameter(Mandatory = $true)]
        [int]$PopulationSize,

        [Parameter(Mandatory = $true)]
        [string]$Symbol
    )

    $GeneratorOutput = & node `
        $GeneratorPath `
        $Seed `
        $PopulationSize `
        $Symbol

    if ($LASTEXITCODE -ne 0) {
        throw (
            "Node population generator failed " +
            "for seed $Seed."
        )
    }

    if (
        [string]::IsNullOrWhiteSpace(
            [string]$GeneratorOutput
        )
    ) {
        throw (
            "Population generator returned " +
            "empty output."
        )
    }

    $Population =
        $GeneratorOutput |
        ConvertFrom-Json

    if (
        @($Population).Count -ne
        $PopulationSize
    ) {
        throw (
            "Generated population count mismatch. " +
            "Expected $PopulationSize but got " +
            "$(@($Population).Count)."
        )
    }

    return @($Population)
}

# ============================================================
# WAIT FOR RUN
# ============================================================

function Wait-ForSpeciesRun {
    param(
        [Parameter(Mandatory = $true)]
        [string]$ExperimentId,

        [Parameter(Mandatory = $true)]
        [string]$RunId
    )

    for (
        $Attempt = 1;
        $Attempt -le $MaxPollAttempts;
        $Attempt++
    ) {
        $Run = Invoke-SpeciesRequest `
            -Method "GET" `
            -Uri (
                "$ApiBase/experiments/" +
                "$ExperimentId/runs/$RunId"
            )

        $Status =
            [string]$Run.status

        $CompletedGenerations =
            $Run.completedGenerationCount

        $RequestedGenerations =
            $Run.requestedGenerationCount

        Write-Host (
            "    Status: {0} | Generations: {1}/{2}" -f `
            $Status,
            $CompletedGenerations,
            $RequestedGenerations
        ) -ForegroundColor DarkGray

        if (
            $Status -eq "completed" -or
            $Status -eq "extinct" -or
            $Status -eq "failed" -or
            $Status -eq "cancelled"
        ) {
            return $Run
        }

        Start-Sleep `
            -Seconds $PollSeconds
    }

    throw (
        "Run timed out after " +
        "$MaxPollAttempts polling attempts."
    )
}

# ============================================================
# SAVE RESULTS
# ============================================================

function Save-Results {
    param(
        [Parameter(Mandatory = $true)]
        [array]$Results
    )

    $Results |
        ConvertTo-Json `
            -Depth 100 |
        Set-Content `
            -Path $JsonResultsPath `
            -Encoding UTF8

    $Results |
        Select-Object `
            seed,
            experimentId,
            runId,
            runStatus,
            qualificationStatus,
            strategyId,
            observedRegimes,
            sufficientlySampledRegimes,
            losingRegimeFraction,
            maximumSingleRegimeDependencyFraction,
            failureReasons,
            regimeFailureReasons |
        Export-Csv `
            -Path $CsvResultsPath `
            -NoTypeInformation `
            -Encoding UTF8
}

# ============================================================
# LOAD BASE REQUEST
# ============================================================

Write-Host ""
Write-Host "============================================" `
    -ForegroundColor Cyan

Write-Host " SPECIES BUILDER-ACCURATE SEED SWEEP" `
    -ForegroundColor Cyan

Write-Host "============================================" `
    -ForegroundColor Cyan

Write-Host ""

if (-not (Test-Path $BasePayloadPath)) {
    throw (
        "seed-base.json not found: " +
        $BasePayloadPath
    )
}

$BasePayloadRaw =
    Get-Content `
        -Path $BasePayloadPath `
        -Raw

$BasePayload =
    $BasePayloadRaw |
    ConvertFrom-Json

if (
    $null -eq
    $BasePayload.initialPopulation
) {
    throw (
        "initialPopulation missing " +
        "from seed-base.json."
    )
}

$PopulationCount =
    @(
        $BasePayload.initialPopulation
    ).Count

if ($PopulationCount -ne 64) {
    throw (
        "Expected 64 strategies " +
        "in seed-base.json but found " +
        "$PopulationCount."
    )
}

if ($StartSeed -lt 1) {
    throw (
        "StartSeed must be at least 1."
    )
}

if ($EndSeed -lt $StartSeed) {
    throw (
        "EndSeed must be >= StartSeed."
    )
}

# ============================================================
# VERIFY OUR GENERATOR AGAINST THE ORIGINAL BUILDER PAYLOAD
#
# seed-base.json was originally created in Builder
# with seed 4252.
#
# Before sweeping anything, regenerate population 4252.
#
# If it does not exactly match the saved Builder payload,
# STOP.
#
# This prevents us from testing a different generator.
# ============================================================

Write-Host "Verifying frontend generator..." `
    -ForegroundColor White

$VerificationSeed =
    [int]$BasePayload.seed

$ExpectedPopulation =
    @(
        $BasePayload.initialPopulation
    )

$GeneratedVerificationPopulation =
    Get-InitialPopulation `
        -Seed $VerificationSeed `
        -PopulationSize $PopulationCount `
        -Symbol ([string]$BasePayload.symbol)

$ExpectedPopulationJson =
    $ExpectedPopulation |
    ConvertTo-Json `
        -Depth 100 `
        -Compress

$GeneratedPopulationJson =
    $GeneratedVerificationPopulation |
    ConvertTo-Json `
        -Depth 100 `
        -Compress

if (
    $ExpectedPopulationJson -ne
    $GeneratedPopulationJson
) {
    throw @"
GENERATOR VERIFICATION FAILED.

The script did not reproduce the initial population
stored in seed-base.json.

Do NOT run the sweep.

This means the family/structure order or generator
implementation does not exactly match the Builder.
"@
}

Write-Host (
    "Generator verification: PASS " +
    "(seed $VerificationSeed reproduced " +
    "all $PopulationCount strategies)"
) -ForegroundColor Green

Write-Host ""

Write-Host "API:              $ApiBase"
Write-Host "Symbol:           $($BasePayload.symbol)"
Write-Host "Population:       $PopulationCount"
Write-Host "Generations:      $($BasePayload.generationCount)"
Write-Host "Timeframe:        $($BasePayload.timeframe)"
Write-Host "Historical start: $($BasePayload.historicalStart)"
Write-Host "Historical end:   $($BasePayload.historicalEnd)"

Write-Host (
    "Families:         " +
    "MOMENTUM, BREAKOUT, VOLATILITY, MEAN_REVERSION"
)

Write-Host (
    "Structures:       " +
    "BULL_CALL_SPREAD, BEAR_PUT_SPREAD"
)

Write-Host "Seeds:            $StartSeed -> $EndSeed"
Write-Host ""

# ============================================================
# SWEEP
# ============================================================

$Results = @()
$QualifiedFound = $false

foreach (
    $Seed in
    $StartSeed..$EndSeed
) {
    Write-Host ""
    Write-Host "============================================" `
        -ForegroundColor Cyan

    Write-Host " SEED $Seed" `
        -ForegroundColor Cyan

    Write-Host "============================================" `
        -ForegroundColor Cyan

    try {
        # ----------------------------------------------------
        # Deep-copy the API request template
        # ----------------------------------------------------

        $Payload =
            $BasePayload |
            ConvertTo-Json `
                -Depth 100 |
            ConvertFrom-Json

        # ----------------------------------------------------
        # EXACT BUILDER BEHAVIOR
        #
        # seed changes
        # AND
        # initial population is regenerated from that seed
        # ----------------------------------------------------

        $GeneratedPopulation =
            Get-InitialPopulation `
                -Seed $Seed `
                -PopulationSize $PopulationCount `
                -Symbol ([string]$BasePayload.symbol)

        $Payload.seed =
            $Seed

        $Payload.name =
            "Golden Demo Seed $Seed"

        $Payload.initialPopulation =
            @($GeneratedPopulation)

        Write-Host (
            "[0/4] Generated deterministic " +
            "initial population from seed $Seed"
        ) -ForegroundColor White

        Write-Host (
            "      Strategies: " +
            "$(@($GeneratedPopulation).Count)"
        ) -ForegroundColor DarkGray

        # ----------------------------------------------------
        # CREATE EXPERIMENT
        # ----------------------------------------------------

        Write-Host `
            "[1/4] Creating experiment..." `
            -ForegroundColor White

        $Experiment =
            Invoke-SpeciesRequest `
                -Method "POST" `
                -Uri "$ApiBase/experiments" `
                -Body $Payload

        $ExperimentId =
            [string]$Experiment.id

        if (
            [string]::IsNullOrWhiteSpace(
                $ExperimentId
            )
        ) {
            throw (
                "Experiment response " +
                "did not contain an id."
            )
        }

        Write-Host (
            "      Experiment: " +
            $ExperimentId
        ) -ForegroundColor DarkGray

        # ----------------------------------------------------
        # RUN
        # ----------------------------------------------------

        Write-Host `
            "[2/4] Starting research run..." `
            -ForegroundColor White

        $RunStart =
            Invoke-SpeciesRequest `
                -Method "POST" `
                -Uri (
                    "$ApiBase/experiments/" +
                    "$ExperimentId/runs"
                )

        $RunId =
            [string]$RunStart.id

        if (
            [string]::IsNullOrWhiteSpace(
                $RunId
            )
        ) {
            throw (
                "Run response did not " +
                "contain an id."
            )
        }

        Write-Host (
            "      Run: " +
            $RunId
        ) -ForegroundColor DarkGray

        # ----------------------------------------------------
        # WAIT
        # ----------------------------------------------------

        Write-Host `
            "[3/4] Waiting for research pipeline..." `
            -ForegroundColor White

        $FinalRun =
            Wait-ForSpeciesRun `
                -ExperimentId $ExperimentId `
                -RunId $RunId

        # ----------------------------------------------------
        # QUALIFICATION
        # ----------------------------------------------------

        Write-Host `
            "[4/4] Reading qualification evidence..." `
            -ForegroundColor White

        $Qualification = $null

        try {
            $Qualification =
                Invoke-SpeciesRequest `
                    -Method "GET" `
                    -Uri (
                        "$ApiBase/experiments/" +
                        "$ExperimentId/runs/" +
                        "$RunId/champion"
                    )
        }
        catch {
            Write-Host `
                "      Champion endpoint unavailable." `
                -ForegroundColor Yellow
        }

        # ----------------------------------------------------
        # STATUS
        # ----------------------------------------------------

        $QualificationStatus =
            "unknown"

        if (
            $null -ne $Qualification -and
            $null -ne $Qualification.status
        ) {
            $QualificationStatus =
                [string]$Qualification.status
        }
        elseif (
            $null -ne
            $FinalRun.qualificationStatus
        ) {
            $QualificationStatus =
                [string]$FinalRun.qualificationStatus
        }

        # ----------------------------------------------------
        # STRATEGY ID
        # ----------------------------------------------------

        $StrategyId = $null

        if (
            $null -ne $Qualification -and
            $null -ne $Qualification.strategyId
        ) {
            $StrategyId =
                [string]$Qualification.strategyId
        }
        elseif (
            $null -ne
            $FinalRun.qualifiedChampionStrategyId
        ) {
            $StrategyId =
                [string]$FinalRun.qualifiedChampionStrategyId
        }
        elseif (
            $null -ne
            $FinalRun.provisionalChampionStrategyId
        ) {
            $StrategyId =
                [string]$FinalRun.provisionalChampionStrategyId
        }

        # ----------------------------------------------------
        # FAILURE REASONS
        # ----------------------------------------------------

        $FailureReasons = @()

        if (
            $null -ne $Qualification -and
            $null -ne
            $Qualification.disqualificationReasons
        ) {
            $FailureReasons =
                @(
                    $Qualification.disqualificationReasons
                )
        }

        $RegimeFailureReasons = @()

        $ObservedRegimes = $null
        $SufficientRegimes = $null
        $LosingRegimeFraction = $null
        $MaximumDependency = $null

        if (
            $null -ne $Qualification -and
            $null -ne $Qualification.regime
        ) {
            if (
                $null -ne
                $Qualification.regime.failureReasons
            ) {
                $RegimeFailureReasons =
                    @(
                        $Qualification.regime.failureReasons
                    )
            }

            if (
                $null -ne
                $Qualification.regime.summary
            ) {
                $ObservedRegimes =
                    $Qualification.regime.summary.observedRegimes

                $SufficientRegimes =
                    $Qualification.regime.summary.sufficientlySampledRegimes

                $LosingRegimeFraction =
                    $Qualification.regime.summary.losingRegimeFraction

                $MaximumDependency =
                    $Qualification.regime.summary.maximumSingleRegimeDependencyFraction
            }
        }

        # ----------------------------------------------------
        # STORE RESULT
        # ----------------------------------------------------

        $Result =
            [PSCustomObject]@{
                seed = $Seed

                experimentId =
                    $ExperimentId

                runId =
                    $RunId

                runStatus =
                    [string]$FinalRun.status

                qualificationStatus =
                    $QualificationStatus

                strategyId =
                    $StrategyId

                observedRegimes =
                    $ObservedRegimes

                sufficientlySampledRegimes =
                    $SufficientRegimes

                losingRegimeFraction =
                    $LosingRegimeFraction

                maximumSingleRegimeDependencyFraction =
                    $MaximumDependency

                failureReasons =
                    ($FailureReasons -join "; ")

                regimeFailureReasons =
                    ($RegimeFailureReasons -join "; ")
            }

        $Results += $Result

        Save-Results `
            -Results $Results

        # ----------------------------------------------------
        # PRINT RESULT
        # ----------------------------------------------------

        Write-Host ""
        Write-Host "RESULT" `
            -ForegroundColor White

        Write-Host "------"

        Write-Host "Seed:          $Seed"

        Write-Host (
            "Run status:    " +
            $FinalRun.status
        )

        Write-Host (
            "Qualification: " +
            $QualificationStatus
        )

        if ($null -ne $ObservedRegimes) {
            Write-Host (
                "Observed regimes:    " +
                $ObservedRegimes
            )
        }

        if ($null -ne $SufficientRegimes) {
            Write-Host (
                "Sufficient regimes:  " +
                $SufficientRegimes
            )
        }

        if ($null -ne $MaximumDependency) {
            Write-Host (
                "Maximum dependency:  " +
                $MaximumDependency
            )
        }

        if ($FailureReasons.Count -gt 0) {
            Write-Host (
                "Failure reason:       " +
                ($FailureReasons -join ", ")
            ) -ForegroundColor Yellow
        }

        if (
            $RegimeFailureReasons.Count -gt 0
        ) {
            Write-Host (
                "Regime reason:        " +
                ($RegimeFailureReasons -join ", ")
            ) -ForegroundColor Yellow
        }

        # ----------------------------------------------------
        # GOLDEN SEED
        # ----------------------------------------------------

        if (
            $QualificationStatus -eq
            "qualified_research_champion"
        ) {
            Write-Host ""

            Write-Host `
                "############################################" `
                -ForegroundColor Green

            Write-Host `
                " TRUE BUILDER GOLDEN SEED FOUND" `
                -ForegroundColor Green

            Write-Host `
                "############################################" `
                -ForegroundColor Green

            Write-Host ""

            Write-Host "Seed:       $Seed" `
                -ForegroundColor Green

            Write-Host "Experiment: $ExperimentId" `
                -ForegroundColor Green

            Write-Host "Run:        $RunId" `
                -ForegroundColor Green

            Write-Host "Strategy:   $StrategyId" `
                -ForegroundColor Green

            Write-Host ""

            $GoldenSeed =
                [PSCustomObject]@{
                    seed = $Seed

                    experimentId =
                        $ExperimentId

                    runId =
                        $RunId

                    strategyId =
                        $StrategyId

                    populationGeneratedFromSeed =
                        $true

                    strategyFamilies =
                        @(
                            "MOMENTUM",
                            "BREAKOUT",
                            "VOLATILITY",
                            "MEAN_REVERSION"
                        )

                    optionStructures =
                        @(
                            "BULL_CALL_SPREAD",
                            "BEAR_PUT_SPREAD"
                        )

                    symbol =
                        [string]$BasePayload.symbol

                    populationSize =
                        $PopulationCount

                    generationCount =
                        [int]$BasePayload.generationCount

                    historicalStart =
                        [string]$BasePayload.historicalStart

                    historicalEnd =
                        [string]$BasePayload.historicalEnd

                    foundAt =
                        (Get-Date).ToString("o")
                }

            $GoldenSeed |
                ConvertTo-Json `
                    -Depth 100 |
                Set-Content `
                    -Path $GoldenSeedPath `
                    -Encoding UTF8

            $QualifiedFound = $true

            break
        }
    }
    catch {
        Write-Host ""

        Write-Host `
            "SEED $Seed ERROR" `
            -ForegroundColor Red

        Write-Host `
            $_.Exception.Message `
            -ForegroundColor Red

        $ErrorResult =
            [PSCustomObject]@{
                seed = $Seed

                experimentId = $null

                runId = $null

                runStatus =
                    "request_failed"

                qualificationStatus =
                    "request_failed"

                strategyId = $null

                observedRegimes = $null

                sufficientlySampledRegimes =
                    $null

                losingRegimeFraction =
                    $null

                maximumSingleRegimeDependencyFraction =
                    $null

                failureReasons =
                    $_.Exception.Message

                regimeFailureReasons =
                    ""
            }

        $Results +=
            $ErrorResult

        Save-Results `
            -Results $Results
    }
}

# ============================================================
# CLEANUP TEMP GENERATOR
# ============================================================

if (Test-Path $GeneratorPath) {
    Remove-Item `
        $GeneratorPath `
        -Force
}

# ============================================================
# FINAL SUMMARY
# ============================================================

Write-Host ""

Write-Host `
    "============================================" `
    -ForegroundColor Cyan

Write-Host `
    " BUILDER-ACCURATE SEED SWEEP FINISHED" `
    -ForegroundColor Cyan

Write-Host `
    "============================================" `
    -ForegroundColor Cyan

Write-Host ""

$Results |
    Select-Object `
        seed,
        runStatus,
        qualificationStatus,
        observedRegimes,
        sufficientlySampledRegimes,
        maximumSingleRegimeDependencyFraction |
    Format-Table `
        -AutoSize

Write-Host ""

Write-Host "Results JSON:"
Write-Host $JsonResultsPath

Write-Host ""

Write-Host "Results CSV:"
Write-Host $CsvResultsPath

Write-Host ""

if ($QualifiedFound) {
    Write-Host `
        "TRUE GOLDEN SEED FILE:" `
        -ForegroundColor Green

    Write-Host `
        $GoldenSeedPath `
        -ForegroundColor Green
}
else {
    Write-Host (
        "No Builder-accurate qualified seed " +
        "found in range " +
        "$StartSeed -> $EndSeed."
    ) -ForegroundColor Yellow

    Write-Host ""

    Write-Host `
        "Try the next range, for example:" `
        -ForegroundColor Yellow

    Write-Host (
        ".\seed-sweep.ps1 " +
        "-StartSeed 21 " +
        "-EndSeed 40"
    ) -ForegroundColor Yellow
}