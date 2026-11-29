// Non-food supplies Smart Add recognizes without asking the AI. Each rule gives the
// standard name the item is saved under, so "flashlights", "Flashlight" and
// "3 LED flashlights" all become one "Flashlight".
//
// Rules are checked top to bottom and the first match wins, so the more specific
// ones come first: water gear before water, "battery pack" before "batteries".
const SUPPLY_RULES = [
  {
    pattern: /\b(?:water\s+)?(?:purification|purifying|chlorine|iodine)\s+(?:tablets?|drops)\b/i,
    name: 'Water purification tablets',
    category: 'liquid',
    resourceType: 'other',
  },
  {
    pattern: /\bwater\s+(?:filters?|purifiers?)\b/i,
    name: 'Water filter',
    category: 'liquid',
    resourceType: 'other',
  },
  {
    // Empty containers for storing water, not the water in them.
    pattern: /\bwater\s+(?:storage\s+)?(?:containers?|jugs?|barrels?|tanks?|bricks?)\b/i,
    name: 'Water storage container',
    category: 'liquid',
    resourceType: 'other',
  },
  {
    // Plain water only: skips drinks like coconut or tonic water, and things like water balloons.
    pattern: /(?<!\b(?:coconut|tonic|rose|vitamin|flavou?red|sparkling|seltzer|soda|salt)[\s-]*)\bwater\b(?![\s-]+(?:heaters?|proof|resistant|shoes?|guns?|balloons?|beds?|parks?|toys?|colou?rs?|paints?))/i,
    name: 'Drinking water',
    category: 'liquid',
    resourceType: 'water',
  },
  {
    // Rechargeable power for phones and devices. This is what the
    // "battery pack" requirement counts.
    pattern: /\b(?:battery[\s-]+packs?|power[\s-]+(?:banks?|stations?)|portable[\s-]+chargers?)\b/i,
    name: 'Battery pack',
    category: 'power',
    resourceType: 'battery_pack',
  },
  {
    // Loose cells. Skips "battery-powered radio" and the like, which are the device.
    pattern: /\bbatter(?:y|ies)\b(?![\s-]+(?:powered|operated))/i,
    name: (text) => {
      const size = text.match(/\b(AAA|AA|9V|C|D)\b/i)?.[1]
      return size ? `${size.toUpperCase()} batteries` : 'Batteries'
    },
    category: 'power',
    resourceType: 'other',
  },
  {
    pattern: /\bflashlights?\b/i,
    name: 'Flashlight',
    category: 'power',
    resourceType: 'flashlight',
  },
  {
    pattern: /\bfirst[\s-]+aid[\s-]+kits?\b/i,
    name: 'First aid kit',
    category: 'medical',
    resourceType: 'first_aid_kit',
  },
  {
    pattern: /\btoilet[\s-]+paper\b/i,
    name: 'Toilet paper',
    category: 'hygiene',
    resourceType: 'sanitation',
  },
  {
    pattern: /\bradios?\b/i,
    name: 'Emergency radio',
    category: 'tools',
    resourceType: 'radio',
  },
  {
    pattern: /\btarps?\b/i,
    name: 'Tarp',
    category: 'shelter',
    resourceType: 'shelter',
  },
  {
    pattern: /\btents?\b/i,
    name: 'Tent',
    category: 'shelter',
    resourceType: 'shelter',
  },
]

const LIQUID_MEASURES = new Set(['gallons', 'liters', 'fluid_ounces'])

// row comes from parseBulkInventory. Returns the standard name, the amount in the
// saved unit ('' when the text doesn't say), and the suggestion, or null.
export function classifySupply(row) {
  const rule = SUPPLY_RULES.find(({ pattern }) => pattern.test(row.name))
  if (!rule) return null

  const name = typeof rule.name === 'function' ? rule.name(row.name) : rule.name

  if (rule.resourceType === 'water') {
    // "28 gallons" and "24 gallons (1)" are amounts of water. "24 bottles" isn't,
    // so it's left blank for the user rather than saved as 24 gallons.
    const known = LIQUID_MEASURES.has(row.measure)
    return {
      name,
      quantity: known ? Math.round(row.amount * (row.count ?? 1) * 100) / 100 : '',
      suggestion: { category: rule.category, resourceType: rule.resourceType, unit: known ? row.measure : 'gallons' },
    }
  }

  // Everything else is counted in pieces. A size like "5 gallon water jug" isn't a count.
  return {
    name,
    quantity: row.count ?? 1,
    suggestion: { category: rule.category, resourceType: rule.resourceType, unit: 'pieces' },
  }
}
