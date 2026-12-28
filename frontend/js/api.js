const API_BASE_URL = 'http://localhost:3000/api';

async function request(endpoint, options = {}) {
  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
  });

  if (response.status === 204) return null;

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.erro || `Erro HTTP ${response.status}`);
  }
  return data;
}

const NexusAPI = {
  listarChamados(filtros = {}) {
    const params = new URLSearchParams();
    Object.entries(filtros).forEach(([key, value]) => {
      if (value) params.set(key, value);
    });
    const query = params.toString() ? `?${params.toString()}` : '';
    return request(`/chamados${query}`);
  },
  obterResumo() {
    return request('/chamados/resumo');
  },
  criarChamado(payload) {
    return request('/chamados', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  atualizarStatus(id, status) {
    return request(`/chamados/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
  },
  excluirChamado(id) {
    return request(`/chamados/${id}`, {
      method: 'DELETE',
    });
  },
};
