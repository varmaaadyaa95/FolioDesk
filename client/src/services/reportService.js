import api from './api';

export async function fetchClientPerformancePreview(clientId) {
  const response = await api.get(`/clients/${clientId}/performance`);
  return response.data;
}

export async function downloadClientPdfReport(
  clientId,
  { range = 'ALL', startDate = '', endDate = '' } = {}
) {
  const params = {};
  if (range === 'CUSTOM') {
    params.startDate = startDate;
    params.endDate = endDate;
  } else {
    params.range = range;
  }

  try {
    const response = await api.get(`/clients/${clientId}/report`, {
      params,
      responseType: 'blob',
    });

    const disposition = response.headers['content-disposition'] || '';
    const match = /filename="([^"]+)"/i.exec(disposition);
    const filename = match?.[1] || `portfolio-report-client-${clientId}.pdf`;

    return {
      blob: response.data,
      filename,
    };
  } catch (err) {
    if (err.data instanceof Blob) {
      const text = await err.data.text();
      try {
        const parsed = JSON.parse(text);
        throw new Error(parsed.message || 'Failed to generate PDF report.');
      } catch (parseErr) {
        if (parseErr instanceof SyntaxError) {
          throw new Error('Failed to generate PDF report.');
        }
        throw parseErr;
      }
    }
    throw err;
  }
}
