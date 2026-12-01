const base = (process.env.EXPO_PUBLIC_API_BASE_URL || 'http://127.0.0.1:8000').replace(/\/$/, '');
export interface Dashboard {
  smiles: number;
  total: number;
  percent: number;
  qualified: number;
  streak: number;
  multiplier: number;
  shareMet: boolean;
  history: {id:string;shop:string;amount:number;method:'smile'|'card';paidAt:string;pending:number}[];
}
export async function loadHome(operationId?: string): Promise<Dashboard> {
  const response = operationId
    ? await fetch(base+'/api/demo/payments', {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({operation_id:operationId})})
    : await fetch(base+'/api/demo/home');
  if (!response.ok) throw new Error('Сервер недоступен');
  return response.json();
}
// Идентификатор для повторной отправки одной демопокупки.
export function demoId() {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
    const n = Math.floor(Math.random()*16);
    return (c==='x'?n:(n&3)|8).toString(16);
  });
}

