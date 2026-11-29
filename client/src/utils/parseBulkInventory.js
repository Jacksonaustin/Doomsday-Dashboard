// Turns what people type or paste into Smart Add, like
// "3 flashlights, Drinking water (28 gallons), rice (20 lbs)", into one row per item.
//
// Each row keeps two numbers apart:
//   count  how many: "3 flashlights", "canned soup (12)"
//   amount a size or volume, with its measure: "28 gallons", "20 lbs"
// "24 gallons of water (1)" has both. What they mean depends on the item, so
// classifySupply and the food classifier decide what gets saved.

const NUMBER = String.raw`(?<number>\d+(?:\.\d+)?)`
// Measures people write next to a number. Container words ("cans", "bags") stay in
// the name because the food classifier uses them.
const MEASURE = String.raw`(?<measure>fl\.?\s*oz|fluid\s+ounces?|gal(?:lons?)?|liters?|litres?|l|ounces?|oz|lbs?|pounds?|kilograms?|kilos?|kg|grams?|g)`

const MEASURE_KEYS = [
  [/^(?:fl\.?\s*oz|fluid\s+ounces?|ounces?|oz)$/i, 'fluid_ounces'],
  [/^gal(?:lons?)?$/i, 'gallons'],
  [/^(?:liters?|litres?|l)$/i, 'liters'],
  [/^(?:lbs?|pounds?)$/i, 'pounds'],
  [/^(?:kilograms?|kilos?|kg)$/i, 'kilograms'],
  [/^(?:grams?|g)$/i, 'grams'],
]

// An amount after the name: "(28 gallons)", "(12)", "x 3", ": 24", "- 20 lbs", " 24"
const TRAILING = [
  new RegExp(String.raw`^(?<rest>.+?)\s*\(\s*${NUMBER}\s*${MEASURE}?\s*\)$`, 'i'),
  new RegExp(String.raw`^(?<rest>.+?)\s*(?:\s[x×]|[:\-–])\s*${NUMBER}\s*${MEASURE}?$`, 'i'),
  new RegExp(String.raw`^(?<rest>.*[^\d\s.])\s+${NUMBER}\s*${MEASURE}?$`, 'i'),
]
// An amount before the name: "24 gallons of water", "3x granola bars", "6 cans of soup"
// The number must be followed by a space, "x" or a measure, so "9V batteries" isn't 9.
const LEADING = new RegExp(
  String.raw`^${NUMBER}\s*(?:[x×]\s+|${MEASURE}\s+|\s(?=\S))(?<rest>.+)$`,
  'i',
)

function measureKey(text) {
  return MEASURE_KEYS.find(([pattern]) => pattern.test(text.trim()))?.[1] ?? null
}

// Fills in count or amount from one regex match, unless that one is already known.
function take(row, match) {
  const { number, measure } = match.groups
  if (measure) {
    if (row.amount !== null) return false
    row.amount = Number(number)
    row.measure = measureKey(measure)
    row.measureText = measure.trim()
  } else {
    if (row.count !== null) return false
    row.count = Number(number)
  }
  return true
}

function parseLine(line) {
  const text = line
    .replace(/^\s*(?:[-*•]|\d+[.)])\s+/, '') // list markers: "- water", "1. water"
    .replace(/^(?:i|we)\s+(?:have|got)\s+/i, '')
    .trim()

  const row = { originalText: text, count: null, amount: null, measure: null, measureText: null }
  let rest = text

  const trailing = TRAILING.map((pattern) => rest.match(pattern)).find(Boolean)
  if (trailing && take(row, trailing)) rest = trailing.groups.rest

  const leading = rest.match(LEADING)
  if (leading && take(row, leading)) rest = leading.groups.rest

  if (row.count === null && /^(?:a|an|one)\s+/i.test(rest)) {
    row.count = 1
    rest = rest.replace(/^(?:a|an|one)\s+/i, '')
  }

  row.name = rest.replace(/^of\s+/i, '').trim() || text
  return row
}

// The food classifier reads a count at the start ("24 canned vegetables") and skips
// sizes like "20 lbs", so rows are put in that order before asking it.
export function classifierText(row) {
  return [
    Number.isInteger(row.count) ? row.count : null,
    row.amount !== null ? `${row.amount} ${row.measureText}` : null,
    row.name,
  ]
    .filter((part) => part !== null)
    .join(' ')
}

export function parseBulkInventory(text) {
  // Split items at commas, semicolons, newlines, or "and 3..."
  return text
    .split(/[,;\n]|\s+and\s+(?=\d+\b)/i)
    .map((part) => part.trim().replace(/^and\s+/i, '').trim())
    .filter(Boolean)
    .map(parseLine)
}
