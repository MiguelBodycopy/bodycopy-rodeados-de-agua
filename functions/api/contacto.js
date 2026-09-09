// Recibe el formulario de la landing y avisa por correo con Resend.
// Necesita la variable de entorno RESEND_API_KEY en el proyecto de Cloudflare Pages.

const DESTINO = 'miguel@bodycopy.es';
const REMITENTE = 'Rodeados de Agua <leads@bodycopy.es>';

export async function onRequestPost({ request, env }) {
  try {
    const tipo = request.headers.get('content-type') || '';
    let datos;
    if (tipo.includes('application/json')) {
      datos = await request.json();
    } else {
      datos = Object.fromEntries(await request.formData());
    }

    const limpio = (v) => (v == null ? '' : String(v)).trim();
    const nombre = limpio(datos.nombre);
    const empresa = limpio(datos.empresa);
    const email = limpio(datos.email);
    const mensaje = limpio(datos.mensaje);

    // Trampa antispam: campo oculto que una persona nunca rellena.
    if (limpio(datos.web) !== '') return respuesta({ ok: true });

    if (!nombre || !email || !mensaje) {
      return respuesta({ ok: false, error: 'Faltan campos obligatorios.' }, 400);
    }
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
      return respuesta({ ok: false, error: 'El correo no parece válido.' }, 400);
    }
    if (mensaje.length > 5000) {
      return respuesta({ ok: false, error: 'El mensaje es demasiado largo.' }, 400);
    }

    const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const fila = (etiqueta, valor) =>
      `<p style="margin:0 0 14px"><strong style="display:block;font-size:12px;letter-spacing:.06em;text-transform:uppercase;color:#666">${etiqueta}</strong>${esc(valor) || '<em style="color:#999">sin indicar</em>'}</p>`;

    const html = `<div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.6;color:#111">
<h2 style="font-size:18px;margin:0 0 20px">Nuevo contacto desde Rodeados de Agua</h2>
${fila('Nombre', nombre)}
${fila('Empresa', empresa)}
${fila('Email', email)}
<p style="margin:0 0 6px"><strong style="display:block;font-size:12px;letter-spacing:.06em;text-transform:uppercase;color:#666">Mensaje</strong></p>
<p style="margin:0;white-space:pre-wrap">${esc(mensaje)}</p>
<p style="margin:24px 0 0;font-size:12px;color:#999">Enviado desde rodeadosdeagua.bodycopy.es</p>
</div>`;

    const envio = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: REMITENTE,
        to: [DESTINO],
        reply_to: email,
        subject: `Nuevo contacto desde Rodeados de Agua — ${nombre}`,
        html,
      }),
    });

    if (!envio.ok) {
      console.log('Resend respondió', envio.status, await envio.text());
      return respuesta({ ok: false, error: 'No se pudo enviar el mensaje.' }, 502);
    }

    return respuesta({ ok: true });
  } catch (e) {
    console.log('Error en el formulario:', e && e.message);
    return respuesta({ ok: false, error: 'Error inesperado.' }, 500);
  }
}

function respuesta(cuerpo, estado = 200) {
  return new Response(JSON.stringify(cuerpo), {
    status: estado,
    headers: { 'content-type': 'application/json; charset=utf-8' },
  });
}
