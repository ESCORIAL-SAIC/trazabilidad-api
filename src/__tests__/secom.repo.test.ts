import { estadoSecom, productoElectrico } from '../repositories/secom.repo';
import * as postgres from '../db/postgres';
import * as sqlserver from '../db/sqlserver';

jest.mock('../db/postgres');
jest.mock('../db/sqlserver');

const mPg = postgres as jest.Mocked<typeof postgres>;
const mSql = sqlserver as jest.Mocked<typeof sqlserver>;

test.each([
  [[], { esProductoElectrico: false, gs1: '' }],
  [[{ producto_gs1: ' 7798013700000 ' }], { esProductoElectrico: true, gs1: '7798013700000' }],
  [[{ producto_gs1: null }], { esProductoElectrico: true, gs1: '' }],
])('productoElectrico: filas %j -> %j', async (rows, esperado) => {
  mPg.pgQuery.mockResolvedValue({ rows } as never);
  expect(await productoElectrico('prod')).toEqual(esperado);
});

test.each([
  [[], 'SIN_ENSAYO'],
  [[{ sql_ensay_ok_todo: 'S' }], 'APROBADO'],
  [[{ sql_ensay_ok_todo: 'N' }], 'FALLIDO'],
])('estadoSecom: filas %j -> %s', async (recordset, esperado) => {
  mSql.mssqlQuery.mockResolvedValue({ recordset } as never);
  expect(await estadoSecom('gs1', 3035811)).toBe(esperado);
  const [sql, params] = mSql.mssqlQuery.mock.calls[0];
  expect(params).toEqual(['gs1', '3035811']);
  expect(sql).toMatch(/TOP 1[\s\S]*ORDER BY sql_ensay_fecha DESC, id_sql DESC/);
});
