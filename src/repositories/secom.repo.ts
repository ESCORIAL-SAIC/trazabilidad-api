import { pgQuery } from '../db/postgres';
import { mssqlQuery } from '../db/sqlserver';

/**
 * Ensayos eléctricos SECOM (tabla efl41_ensayos en SQL Server, base Etiquetas).
 * Sin equivalente en Delphi: control nuevo.
 */

export type EstadoSecom = 'SIN_ENSAYO' | 'APROBADO' | 'FALLIDO';

/** Indica si el producto tiene conexión eléctrica (SEGMENTO5) y su GS1 ('' si no tiene). */
export async function productoElectrico(
  productoId: string,
): Promise<{ esProductoElectrico: boolean; gs1: string }> {
  const r = await pgQuery<{ producto_gs1: string | null }>(
    `SELECT up.codigogs1 AS producto_gs1
       FROM producto p
       LEFT JOIN v_segmento seg ON seg.id = p.segmento_id
       LEFT JOIN ud_producto up ON p.boextension_id = up.id
      WHERE p.activestatus = 0 AND seg.segmento5_id IS NOT NULL
        AND p.id = $1`,
    [productoId],
  );
  return {
    esProductoElectrico: r.rows.length > 0,
    gs1: (r.rows[0]?.producto_gs1 ?? '').trim(),
  };
}

/** Estado según el ÚLTIMO ensayo de la unidad: un OK seguido de una falla es FALLIDO. */
export async function estadoSecom(gs1: string, etiqueta: number): Promise<EstadoSecom> {
  // nro_serie viene con ceros a la izquierda; se quitan para comparar con la etiqueta.
  // ponytail: la función sobre la columna impide usar índice por serie; si la tabla
  // crece, agregar columna calculada indexada.
  const r = await mssqlQuery<{ sql_ensay_ok_todo: string }>(
    `SELECT TOP 1 sql_ensay_ok_todo
       FROM Etiquetas.dbo.efl41_ensayos
      WHERE sql_ensay_producto_codigo = @p0
        AND SUBSTRING(sql_ensay_nro_serie,
              PATINDEX('%[^0]%', sql_ensay_nro_serie + '.'), 12) = @p1
      ORDER BY sql_ensay_fecha DESC, id_sql DESC`,
    [gs1, String(etiqueta)],
  );
  if (r.recordset.length === 0) return 'SIN_ENSAYO';
  return r.recordset[0].sql_ensay_ok_todo === 'S' ? 'APROBADO' : 'FALLIDO';
}
