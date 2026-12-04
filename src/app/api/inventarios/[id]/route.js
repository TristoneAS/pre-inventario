import { connection } from "next/server";
import { requireAdmin } from "../../../libs/adminSession";
import { editarInventario, eliminarInventario } from "../../../libs/inventarios";

export async function PUT(request, { params }) {
  await connection();
  const denied = await requireAdmin();
  if (denied) return denied;

  try {
    const { id } = await params;
    const body = await request.json();
    const inventario = await editarInventario(id, body?.nombre);
    return Response.json({ inventario });
  } catch (error) {
    console.error(error);
    return Response.json(
      { error: error.message || "No se pudo editar el inventario" },
      { status: error.status || 500 },
    );
  }
}

export async function DELETE(_request, { params }) {
  await connection();
  const denied = await requireAdmin();
  if (denied) return denied;

  try {
    const { id } = await params;
    const inventario = await eliminarInventario(id);
    return Response.json({ inventario });
  } catch (error) {
    console.error(error);
    return Response.json(
      { error: error.message || "No se pudo eliminar el inventario" },
      { status: error.status || 500 },
    );
  }
}
