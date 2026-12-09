import { useEffect, useMemo, useState } from "react"
import { useNavigate } from "react-router-dom"
import { Calculator, Clock, Wind, Waves, ArrowRight, AlertTriangle, Ship } from "lucide-react"
import { getAllDives } from "../api/diveApi"
import { calculateSAC } from "../components/DiveCalculations"
import "./PlannerPage.css"

/**
 * Recreational, no-decompression planning only. This is an estimate, not a
 * dive computer and not a substitute for training or a recognised dive plan.
 *
 * NDL values: PADI Recreational Dive Planner (RDP), metric/sea-level side
 * (Table 1, 2008 edition). Depths that fall between columns are rounded UP to
 * the next tabulated depth, matching the RDP rounding rule.
 *
 * Surface interval: single 60-minute nitrogen half-time Haldane model
 * (NOAA Diving Manual), targeting a residual tissue excess of at most 25% of
 * the next dive's no-decompression tissue excess, with the RDP 1-hour minimum
 * surface interval. This is intentionally conservative and approximate.
 */
const NDL_TABLE = [
  { depth: 10, ndl: 219 },
  { depth: 12, ndl: 147 },
  { depth: 14, ndl: 98 },
  { depth: 16, ndl: 72 },
  { depth: 18, ndl: 56 },
  { depth: 20, ndl: 45 },
  { depth: 22, ndl: 37 },
  { depth: 25, ndl: 29 },
  { depth: 30, ndl: 20 },
  { depth: 35, ndl: 14 },
  { depth: 40, ndl: 9 },
]

const N2_HALF_TIME_MIN = 60
const N2_K = Math.LN2 / N2_HALF_TIME_MIN
const SURFACE_N2 = 0.79 // inspired N2 fraction of air, in ata
const MAX_RECREATIONAL_DEPTH_M = 40
const MIN_SURFACE_INTERVAL_MIN = 60
const MAX_SURFACE_INTERVAL_MIN = 24 * 60
const RESIDUAL_TARGET = 0.25

const FT_PER_M = 3.28084
const L_PER_CUFT = 28.3168
const PSI_PER_BAR = 14.5038

function ndlForDepth(depthM) {
  if (!Number.isFinite(depthM) || depthM <= 0) return null
  if (depthM > MAX_RECREATIONAL_DEPTH_M) return null
  if (depthM <= NDL_TABLE[0].depth) return NDL_TABLE[0].ndl
  for (const row of NDL_TABLE) {
    if (depthM <= row.depth) return row.ndl
  }
  return null
}

function inspiredN2(depthM) {
  return SURFACE_N2 * (1 + depthM / 10)
}

function tissueExcessAfter(depthM, minutes) {
  const pi = inspiredN2(depthM)
  const tissue = pi + (SURFACE_N2 - pi) * Math.exp(-N2_K * minutes)
  return Math.max(0, tissue - SURFACE_N2)
}

function formatMinutes(total) {
  const rounded = Math.max(0, Math.round(total))
  const h = Math.floor(rounded / 60)
  const m = rounded % 60
  if (h === 0) return `${m} min`
  if (m === 0) return `${h} h`
  return `${h} h ${m} min`
}

export default function PlannerPage() {
  const navigate = useNavigate()
  const isMetric = useMemo(() => {
    const raw = localStorage.getItem("useMetric")
    return raw !== null ? JSON.parse(raw) : true
  }, [])

  // Inputs are kept in the diver's display units and converted internally.
  const [depth, setDepth] = useState(isMetric ? 18 : 60)
  const [nextDepth, setNextDepth] = useState(isMetric ? 18 : 60)
  const [bottomTime, setBottomTime] = useState(40)
  const [volume, setVolume] = useState(isMetric ? 12 : 0.42) // L / cuft
  const [startPressure, setStartPressure] = useState(isMetric ? 200 : 3000) // bar / psi
  const [reservePressure, setReservePressure] = useState(isMetric ? 50 : 725)
  const [sac, setSac] = useState(isMetric ? 20 : 0.71) // L/min / cuft/min

  const [lastDive, setLastDive] = useState(null)
  const [prefillStatus, setPrefillStatus] = useState("")

  useEffect(() => {
    let cancelled = false
    async function loadLastDive() {
      const dives = await getAllDives()
      if (cancelled || !Array.isArray(dives) || dives.length === 0) return
      const sorted = [...dives]
        .filter((d) => d.date)
        .sort((a, b) => new Date(b.date) - new Date(a.date))
      if (sorted[0]) setLastDive(sorted[0])
    }
    loadLastDive()
    return () => { cancelled = true }
  }, [])

  const depthM = isMetric ? Number(depth) : Number(depth) / FT_PER_M
  const nextDepthM = isMetric ? Number(nextDepth) : Number(nextDepth) / FT_PER_M
  const volumeL = isMetric ? Number(volume) : Number(volume) * L_PER_CUFT
  const startBar = isMetric ? Number(startPressure) : Number(startPressure) / PSI_PER_BAR
  const reserveBar = isMetric ? Number(reservePressure) : Number(reservePressure) / PSI_PER_BAR
  const sacLpm = isMetric ? Number(sac) : Number(sac) * L_PER_CUFT

  const estimate = useMemo(() => {
    if (!(depthM > 0) || !(volumeL > 0) || !(sacLpm > 0) || !(startBar > 0)) return null

    const ndl = ndlForDepth(depthM)
    const beyondRecreational = depthM > MAX_RECREATIONAL_DEPTH_M
    const atmosphere = 1 + depthM / 10

    const usableFreeLiters = Math.max(0, (startBar - reserveBar) * volumeL)
    const gasMinutes = usableFreeLiters / (sacLpm * atmosphere)

    const requestedTime = Number(bottomTime) > 0 ? Number(bottomTime) : ndl
    const limit = ndl != null ? Math.min(ndl, gasMinutes) : gasMinutes
    const limitedByGas = gasMinutes <= (ndl ?? Infinity)
    const plannedTime = Math.min(requestedTime, limit)
    const exceedsNdl = ndl != null && requestedTime > ndl

    const nextNdl = ndlForDepth(nextDepthM)
    let surfaceInterval = MIN_SURFACE_INTERVAL_MIN
    let residualRnt = 0
    let adjustedNextNdl = nextNdl

    if (plannedTime > 0 && nextNdl != null) {
      const diveExcess = tissueExcessAfter(depthM, plannedTime)
      const targetExcess = RESIDUAL_TARGET * tissueExcessAfter(nextDepthM, nextNdl)
      if (targetExcess > 0 && diveExcess > targetExcess) {
        surfaceInterval = -Math.log(targetExcess / diveExcess) / N2_K
      }
      surfaceInterval = Math.min(MAX_SURFACE_INTERVAL_MIN, Math.max(MIN_SURFACE_INTERVAL_MIN, surfaceInterval))

      const residualExcess = diveExcess * Math.exp(-N2_K * surfaceInterval)
      const equivalence = Math.min(1, residualExcess / Math.max(targetExcess / RESIDUAL_TARGET, 1e-6))
      residualRnt = Math.min(nextNdl, nextNdl * equivalence)
      adjustedNextNdl = Math.max(0, nextNdl - residualRnt)
    }

    return {
      ndl,
      nextNdl,
      beyondRecreational,
      atmosphere,
      gasMinutes,
      limit,
      limitedByGas,
      plannedTime,
      exceedsNdl,
      surfaceInterval,
      residualRnt,
      adjustedNextNdl,
    }
  }, [depthM, nextDepthM, volumeL, startBar, reserveBar, sacLpm, bottomTime])

  function applyLastDive() {
    if (!lastDive) return
    const d = lastDive
    setDepth(isMetric ? Math.round(Number(d.depthMeters) || 18) : Math.round((Number(d.depthMeters) || 5.5) * FT_PER_M))
    setNextDepth(isMetric ? Math.round(Number(d.depthMeters) || 18) : Math.round((Number(d.depthMeters) || 5.5) * FT_PER_M))
    if (d.cylinderVolumeLiters) {
      setVolume(isMetric ? Number(d.cylinderVolumeLiters) : Number(d.cylinderVolumeLiters) / L_PER_CUFT)
    }
    if (d.pressureStartBar) {
      setStartPressure(isMetric ? Number(d.pressureStartBar) : Number(d.pressureStartBar) * PSI_PER_BAR)
    }
    const lastSac = parseFloat(calculateSAC(d))
    if (!isNaN(lastSac) && lastSac > 0) {
      setSac(isMetric ? lastSac : lastSac / L_PER_CUFT)
    }
    setPrefillStatus(`Prefilled from "${d.diveTitle || "your last dive"}"`)
  }

  const displayDepth = (meters) => isMetric ? `${Math.round(meters)} m` : `${Math.round(meters * FT_PER_M)} ft`
  const displayVolume = (liters) => isMetric ? `${liters.toFixed(1)} L` : `${(liters / L_PER_CUFT).toFixed(1)} cuft`
  const depthUnit = isMetric ? "m" : "ft"
  const volumeUnit = isMetric ? "L" : "cuft"
  const pressureUnit = isMetric ? "bar" : "psi"
  const sacUnit = isMetric ? "L/min" : "cuft/min"

  return (
    <div className="page planner-page">
      <header className="page-header">
        <div>
          <h1 className="page-header__title">Dive Planner</h1>
          <p className="page-header__subtitle">
            No-decompression bottom time, gas, and surface interval estimate
          </p>
        </div>
        <div className="page-header__actions">
          <button className="btn btn--ghost" onClick={() => navigate("/")}>← Dashboard</button>
          <button
            className="btn"
            onClick={applyLastDive}
            disabled={!lastDive}
            title={lastDive ? `Use ${lastDive.diveTitle || "last dive"}` : "No logged dives yet"}
          >
            <Ship size={16} /> Plan from last dive
          </button>
        </div>
      </header>

      <div className="planner-grid">
        <form className="card planner-form" onSubmit={(e) => e.preventDefault()}>
          <h2 className="card__title">Plan the dive</h2>
          <p className="planner-intro">
            Square profile, air, sea level. Depths are rounded up to the next RDP
            table column, so the result is slightly conservative.
          </p>

          {prefillStatus && <p className="planner-prefill">{prefillStatus}</p>}

          <div className="planner-field-row">
            <label className="field">
              <span className="field__label">Dive depth ({depthUnit})</span>
              <input
                type="number"
                min="1"
                step="1"
                value={depth}
                onChange={(e) => setDepth(e.target.value)}
              />
            </label>
            <label className="field">
              <span className="field__label">Next dive depth ({depthUnit})</span>
              <input
                type="number"
                min="1"
                step="1"
                value={nextDepth}
                onChange={(e) => setNextDepth(e.target.value)}
              />
            </label>
          </div>

          <label className="field">
            <span className="field__label">Planned bottom time (min)</span>
            <input
              type="number"
              min="1"
              step="1"
              value={bottomTime}
              onChange={(e) => setBottomTime(e.target.value)}
            />
            <span className="field__hint">The estimate never recommends exceeding the NDL or your gas.</span>
          </label>

          <div className="planner-field-row">
            <label className="field">
              <span className="field__label">Cylinder volume ({volumeUnit})</span>
              <input
                type="number"
                min="0.1"
                step="0.1"
                value={volume}
                onChange={(e) => setVolume(e.target.value)}
              />
            </label>
            <label className="field">
              <span className="field__label">SAC ({sacUnit})</span>
              <input
                type="number"
                min="0.1"
                step="0.1"
                value={sac}
                onChange={(e) => setSac(e.target.value)}
              />
            </label>
          </div>

          <div className="planner-field-row">
            <label className="field">
              <span className="field__label">Start pressure ({pressureUnit})</span>
              <input
                type="number"
                min="0"
                step="1"
                value={startPressure}
                onChange={(e) => setStartPressure(e.target.value)}
              />
            </label>
            <label className="field">
              <span className="field__label">Reserve ({pressureUnit})</span>
              <input
                type="number"
                min="0"
                step="1"
                value={reservePressure}
                onChange={(e) => setReservePressure(e.target.value)}
              />
            </label>
          </div>
        </form>

        <section className="card planner-result" aria-live="polite">
          <h2 className="card__title">Estimate</h2>

          {!estimate ? (
            <p className="planner-empty">Enter a depth, gas and SAC to see an estimate.</p>
          ) : (
            <>
              {estimate.beyondRecreational && (
                <div className="planner-warning">
                  <AlertTriangle size={16} />
                  <span>Deeper than 40 m is outside recreational no-decompression planning. This tool stops at the RDP limits.</span>
                </div>
              )}
              {estimate.exceedsNdl && (
                <div className="planner-warning planner-warning--danger">
                  <AlertTriangle size={16} />
                  <span>
                    The requested time exceeds the {estimate.ndl} min NDL at {displayDepth(depthM)}.
                    That would require decompression, which this planner does not cover.
                  </span>
                </div>
              )}

              <div className="planner-metric planner-metric--hero">
                <span className="planner-metric__label">
                  <Clock size={16} /> Maximum bottom time
                </span>
                <span className="planner-metric__value">{formatMinutes(estimate.limit)}</span>
                <span className="planner-metric__note">
                  {estimate.limitedByGas ? "Gas-limited" : "NDL-limited"} · {estimate.ndl ?? "—"} min NDL
                </span>
              </div>

              <div className="planner-metrics">
                <div className="planner-metric">
                  <span className="planner-metric__label"><Wind size={16} /> Gas at depth</span>
                  <span className="planner-metric__value">{formatMinutes(estimate.gasMinutes)}</span>
                  <span className="planner-metric__note">{displayVolume(volumeL)} @ {displayDepth(depthM)} · {estimate.atmosphere.toFixed(2)} ata</span>
                </div>
                <div className="planner-metric">
                  <span className="planner-metric__label"><Waves size={16} /> Depth allowance</span>
                  <span className="planner-metric__value">
                    {estimate.ndl != null ? `${formatMinutes(estimate.ndl)}` : "Not applicable"}
                  </span>
                  <span className="planner-metric__note">PADI RDP no-decompression limit</span>
                </div>
              </div>

              <div className="planner-metric planner-metric--interval">
                <span className="planner-metric__label">
                  <ArrowRight size={16} /> Surface interval before next dive
                </span>
                <span className="planner-metric__value">
                  {formatMinutes(estimate.surfaceInterval)}
                </span>
                <span className="planner-metric__note">
                  After {formatMinutes(estimate.plannedTime)} at {displayDepth(depthM)} ·
                  next dive to {displayDepth(nextDepthM)}
                  {estimate.nextNdl != null && (
                    <> · adjusted NDL ≈ {formatMinutes(estimate.adjustedNextNdl)}</>
                  )}
                </span>
              </div>

              <p className="planner-disclaimer">
                Planning estimate only: PADI RDP no-decompression limits + a single
                60-minute nitrogen half-time model for the surface interval. It is
                not a dive computer, does not plan decompression, and does not
                replace training. Follow the 24-hour no-fly guidance after diving.
              </p>
            </>
          )}
        </section>
      </div>

      <p className="planner-footnote">
        <Calculator size={14} /> No-decompression, single-gas recreational planning. Cold water,
        exertion, altitude and multi-day repetitive diving all require extra conservatism.
      </p>
    </div>
  )
}
