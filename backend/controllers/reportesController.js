import { reporteMensual, reporteSemanal } from "../services/reporteService.js";
import { mesActual, semanaActual, validarMes } from "../utils/fechas.js";

// GET /api/reportes/mensual?tipo=mensual|semanal&mes=AAAA-MM&semana=AAAA-MM-DD
export async function obtenerReporteMensual(req, res) {
  if (req.query.tipo === "semanal") {
    const semana = req.query.semana || semanaActual();
    return res.json(await reporteSemanal(semana));
  }
  const mes = validarMes(req.query.mes ?? mesActual());
  res.json(await reporteMensual(mes));
}