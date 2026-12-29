const API_BASE_URL = '/api';

async function request(endpoint, options = {}) {
  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
  });

  if (response.status === 401) {
    if (window.location.pathname !== '/suporte/login') {
      window.location.replace('/suporte/login');
    }
    throw new Error('Sessão expirada. Faça login novamente.');
  }

  if (response.status === 204) return null;

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.erro || `Erro HTTP ${response.status}`);
  }
  return data;
}

const NexusAPI = {
  verificarSaude() {
    return request('/health');
  },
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
  buscarChamado(id) {
    return request(`/chamados/${id}`);
  },
  criarChamado(payload) {
    return request('/chamados', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  atualizarChamado(id, payload) {
    return request(`/chamados/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },
  alterarStatus(id, status) {
    return request(`/chamados/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
  },
  atualizarStatus(id, status) {
    return this.alterarStatus(id, status);
  },
  excluirChamado(id) {
    return request(`/chamados/${id}`, {
      method: 'DELETE',
    });
  },
};
