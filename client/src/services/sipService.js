import api from './api';

export async function fetchSipsOverview(params = {}) {
  const cleanParams = Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== '' && v !== null && v !== undefined)
  );
  const response = await api.get('/sips', { params: cleanParams });
  return response.data;
}

export async function fetchSipById(sipId) {
  const response = await api.get(`/sips/${sipId}`);
  return response.data;
}

export async function createSipPlan(payload) {
  const response = await api.post('/sips', payload);
  return response.data.sip;
}

export async function updateSipPlan(sipId, payload) {
  const response = await api.put(`/sips/${sipId}`, payload);
  return response.data.sip;
}

export async function updateSipStatus(sipId, status) {
  const response = await api.patch(`/sips/${sipId}/status`, { status });
  return response.data.sip;
}

export async function deleteSipPlan(sipId) {
  const response = await api.delete(`/sips/${sipId}`);
  return response.data;
}

export async function fetchSipReminders() {
  const response = await api.get('/sips/reminders');
  return response.data.reminders;
}

export async function triggerSipReminderCheck() {
  const response = await api.post('/sips/reminders/check');
  return response.data;
}

export async function markSipReminderRead(reminderId) {
  const response = await api.patch(`/sips/reminders/${reminderId}/read`);
  return response.data.reminder;
}

export async function markAllSipRemindersRead() {
  const response = await api.patch('/sips/reminders/read-all');
  return response.data;
}
