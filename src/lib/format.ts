// Formateo de pesos chilenos: formatCLP(1234567) -> "$1.234.567"
export function formatCLP(n: number): string {
  return "$" + Math.round(n).toLocaleString("es-CL");
}

// Ahorro porcentual del precio mayorista respecto al retail. 0 si no aplica.
export function savingsPercent(retailPrice: number, wholesalePrice: number): number {
  if (retailPrice <= 0 || wholesalePrice >= retailPrice) return 0;
  return Math.round((1 - wholesalePrice / retailPrice) * 100);
}
