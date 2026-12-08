// Type and category filters of the move lists.

/** No filter on: every move is shown. */
export function emptyMoveFilters() {
  return { types: [], categories: [] };
}

/**
 * Whether a move passes the filters. Within types (and within categories) any selected value
 * matches; both groups must match. An empty group accepts everything.
 * @param {{types:number[], categories:string[]}} filters
 * @param {number} type      the move's type for this member (after abilities and Hidden Power)
 * @param {string} category  Physical, Special or Status
 */
export function matchesMoveFilters(filters, type, category) {
  return (!filters.types.length || filters.types.includes(type))
    && (!filters.categories.length || filters.categories.includes(category));
}

/** Adds the value to the list, or removes it if it was there. */
export function toggleValue(list, value) {
  const i = list.indexOf(value);
  if (i >= 0) list.splice(i, 1);
  else list.push(value);
}
