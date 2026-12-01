import express from "express";
import FinancialTransfersControllers from "./financialTransfersControllers.js";

const router = express.Router();
const controller = new FinancialTransfersControllers();
const respond = (res, result) => res.status(result.statusCode).send(result);

/* EN: Register list before the parameterized detail route.
   PT: Registra a listagem antes da rota parametrizada de detalhes. */
router.get("/", async (req, res) => respond(res, await controller.list(req.query || {})));
router.get("/:id", async (req, res) => respond(res, await controller.getById(req.params.id)));
router.post("/", async (req, res) => respond(res, await controller.create(req.body || {})));
router.post("/:id/reverse", async (req, res) =>
  respond(res, await controller.reverse(req.params.id, req.body || {})));

export default router;
