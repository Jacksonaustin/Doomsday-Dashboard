// Keeps one inventory row per supply: adding "2 flashlights" when you already have
// "Flashlight" raises that row's quantity instead of creating a second one.

// "Flashlights", "flashlight" and "FLASHLIGHT!" all compare the same.
export function normalizeName(name) {
  return String(name)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .split(' ')
    .map((word) => (word.length > 3 ? word.replace(/ies$/, 'y').replace(/(?<![su])s$/, '') : word))
    .join(' ')
}

// Supplies a household keeps as one row, so a name that contains the other is the
// same thing: "Water" and "Drinking water", "Flashlight" and "LED flashlight".
// Not food or "other": "Rice" and "Rice cakes" are different items.
const ONE_ROW_TYPES = new Set(['water', 'flashlight', 'radio', 'first_aid_kit', 'battery_pack'])

function sameKind(a, b) {
  return a.category === b.category && a.resourceType === b.resourceType && a.unit === b.unit
}

function containsWords(longer, shorter) {
  return ` ${longer} `.includes(` ${shorter} `)
}

function sameItem(a, b) {
  if (!sameKind(a, b)) return false

  const nameA = normalizeName(a.name)
  const nameB = normalizeName(b.name)
  if (nameA === nameB) return true

  return ONE_ROW_TYPES.has(a.resourceType) && (containsWords(nameA, nameB) || containsWords(nameB, nameA))
}

function addQuantities(a, b) {
  return Math.round((Number(a) + Number(b)) * 100) / 100
}

// The inventory item `data` should be added to, or null. An exact name wins over
// a looser match.
export function findMatchingItem(items, data) {
  const name = normalizeName(data.name)
  return (
    items.find((item) => sameKind(item, data) && normalizeName(item.name) === name) ??
    items.find((item) => sameItem(item, data)) ??
    null
  )
}

// Combines entries that are the same supply, e.g. "flashlight, 2 flashlights".
// Works on saved-item data, or on preview rows with getData returning their item data.
// Kept separate: rows getData returns null for (no category picked yet), and rows with
// a blank quantity, so "28 gallons" isn't lost by adding it to a blank.
export function mergeDuplicates(list, getData = (entry) => entry) {
  const merged = []

  for (const entry of list) {
    const data = getData(entry)
    const match = data && entry.quantity !== '' && merged.find((other) => {
      const otherData = getData(other)
      return otherData && other.quantity !== '' && sameItem(otherData, data)
    })

    if (match) {
      match.quantity = addQuantities(match.quantity, entry.quantity)
    } else {
      merged.push({ ...entry })
    }
  }

  return merged
}

// The fields to save when adding `quantity` to an item that's already in inventory.
// `name` replaces the old name, e.g. "flashlights" becomes the standard "Flashlight".
export function mergedItemData(existing, quantity, name = existing.name) {
  return {
    name,
    category: existing.category,
    resourceType: existing.resourceType,
    unit: existing.unit,
    quantity: addQuantities(existing.quantity, quantity),
    ...(existing.resourceType === 'drink' ? { shelfStable: existing.shelfStable } : {}),
    ...(existing.expiresAt ? { expiresAt: existing.expiresAt } : {}),
  }
}
