const HIGH_IMPACT_ACTIONS = new Set(['club_notify_all','club_cancel_event','club_bulk_schedule_change','club_bulk_group_change','club_admin_change']);

function normalizeAction(action = {}) {
  return { type: String(action.type || '').trim().slice(0, 80), clubId: String(action.clubId || '').trim(), idempotencyKey: String(action.idempotencyKey || '').trim().slice(0, 160), affectedScope: action.affectedScope && typeof action.affectedScope === 'object' ? action.affectedScope : {}, confirmed: action.confirmed === true };
}

function confirmationRequirement(action) {
  const normalized = normalizeAction(action);
  if (!HIGH_IMPACT_ACTIONS.has(normalized.type)) return { required: false, ...normalized };
  return { required: true, ...normalized, ready: normalized.confirmed, status: normalized.confirmed ? 'approved' : 'awaiting_confirmation', prompt: normalized.confirmed ? null : `This action affects ${normalized.affectedScope.label || 'multiple club records'}. Confirm before I proceed.` };
}

module.exports = { HIGH_IMPACT_ACTIONS, normalizeAction, confirmationRequirement };
