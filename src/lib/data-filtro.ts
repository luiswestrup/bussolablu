/** Vazio remove o filtro; anos parciais do campo nativo não são datas confirmadas. */
export function dataFiltroCompleta(valor: string): boolean {
  if (valor === "") return true;
  if (!/^[1-9]\d{3}-\d{2}-\d{2}$/.test(valor)) return false;
  const data = new Date(`${valor}T12:00:00Z`);
  return !Number.isNaN(data.getTime()) && data.toISOString().slice(0, 10) === valor;
}