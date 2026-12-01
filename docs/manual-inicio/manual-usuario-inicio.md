# Manual de usuario — Módulo Inicio

**Sistema:** Meritocracia · Valoración de Méritos · Poder Judicial del Perú  
**Versión del manual:** 1.0 · **Fecha:** 6 de noviembre de 2026

## 1. Objetivo y alcance

Este manual explica cómo utilizar Inicio para consultar resoluciones y lineamientos institucionales y acceder a las funciones frecuentes de la plataforma. Para el administrador, incluye la publicación y el reemplazo de documentos PDF.

Las imágenes son capturas de la aplicación ejecutada localmente con una sesión y respuestas de servicio simuladas. Los usuarios y documentos son ficticios. Ilustran los controles de la interfaz; no acreditan operaciones sobre el servicio institucional. El menú lateral puede mostrar otras opciones según los permisos de su cuenta.

## 2. Requisitos y permisos

Necesita la dirección institucional de la plataforma, una cuenta habilitada y una sesión vigente. Para consultar la vista previa, el navegador debe permitir la visualización de PDF. Para publicar o reemplazar, prepare un archivo PDF no vacío de hasta 5 MB; prevalece el límite que muestre la pantalla de su ambiente.

| Acción | Administrador | Usuario Registrador |
| --- | --- | --- |
| Consultar el listado y cambiar de página | Sí | Sí |
| Abrir vista previa | Sí | Sí |
| Descargar mediante el botón del listado | No se muestra ese botón | Sí |
| Publicar documentos | Sí | No |
| Reemplazar documentos | Sí | No |
| Utilizar accesos rápidos | Accesos administrativos | Mis tareas frecuentes |

## 3. Ingresar y reconocer la pantalla

1. Abra la dirección de la plataforma que le haya proporcionado su institución.
2. Inicie sesión con su cuenta y complete la selección de perfil si el sistema la solicita.
3. Seleccione **Inicio** en el menú lateral. Si el menú está oculto, pulse el botón de tres líneas de la cabecera para desplegarlo.
4. Verifique su usuario y perfil en la esquina superior derecha.
5. Identifique el bloque **Resoluciones y Lineamientos** y el bloque de accesos rápidos correspondiente a su perfil.

**Resultado esperado:** se muestra la bienvenida **Valoración de Méritos** y las acciones habilitadas para su perfil.

![Figura 1. Inicio del administrador: carga de PDF, listado y accesos administrativos.](capturas/01-inicio-administrador.png)

La cabecera permite desplegar el menú lateral y abrir el menú de usuario. En el panel izquierdo del contenido se administran o consultan documentos; el panel derecho reúne accesos a otros módulos. Si alguna zona queda fuera de la vista, desplácese hacia abajo.

![Figura 2. Inicio del Usuario Registrador: listado con vista previa y descarga.](capturas/07-inicio-registrador.png)

## 4. Consultar documentos y recorrer el listado

**Disponible para:** ambos perfiles.

1. Ingrese a **Inicio** y ubique **Resoluciones y Lineamientos**.
2. Espere a que termine **Cargando documentos...**.
3. Revise el nombre, el tipo (**Resolución** o **Lineamiento**) y la fecha de cada documento. En la vista administrativa, la fecha aparece junto a **Actualizado**.
4. Si necesita ver más registros, ubique el paginador debajo del listado.
5. Abra **Elementos por página** y elija **5**, **10** o **20**.
6. Use las flechas para avanzar o retroceder. Una flecha deshabilitada indica que no hay una página disponible en esa dirección.
7. Espere a que desaparezca **Actualizando listado...** antes de continuar.

**Resultado esperado:** se muestran los documentos de la página seleccionada y el rango de registros del listado. En la figura hay solo dos documentos; por eso las flechas están deshabilitadas.

![Figura 3. Selector de cantidad de documentos por página.](capturas/09-paginacion.png)

Si aparece **No hay documentos publicados.** en administración o **No hay documentos disponibles.** en consulta, el listado no contiene documentos en ese momento. El registrador debe solicitar al administrador la publicación que necesite.

## 5. Abrir y cerrar una vista previa

**Disponible para:** ambos perfiles. **Requisito:** que exista un documento publicado.

1. Localice el documento que desea revisar.
2. Pulse el botón con el **icono de ojo** de esa fila. Su nombre accesible es **Vista previa de [nombre del documento]**.
3. Espere mientras la ventana muestra **Cargando vista previa...**.
4. Revise que el título corresponda al documento elegido y lea el PDF en el visor.
5. Desplácese dentro del visor para recorrer el contenido. Los controles adicionales del visor dependen de su navegador.
6. Pulse la **X** de la esquina superior derecha de la ventana para cerrar la vista previa.

**Resultado esperado:** puede leer el documento y regresar al listado sin salir de Inicio. El icono de ojo queda temporalmente deshabilitado mientras se obtiene ese documento.

![Figura 4. Ventana de vista previa de un documento de ejemplo.](capturas/08-vista-previa.png)

## 6. Descargar un documento

**Disponible para:** Usuario Registrador, mediante el botón **Descargar** del listado. Véase la figura 2.

1. Localice la resolución o el lineamiento que necesita.
2. Si desea verificar su contenido antes de guardarlo, utilice la vista previa y ciérrela.
3. Pulse **Descargar** en la fila del documento elegido.
4. Si el navegador solicita una ubicación, seleccione la carpeta de destino y confirme el guardado. Si no pregunta, revise su carpeta de descargas.
5. Abra el archivo descargado y verifique su contenido.

**Resultado esperado:** se guarda un archivo PDF con el nombre del documento. La aplicación añade la extensión `.pdf` cuando corresponde. La vista administrativa muestra **Reemplazar** en esa posición.

## 7. Publicar una resolución o un lineamiento

**Disponible para:** Administrador. **Requisito:** contar con el PDF que va a publicar.

1. Ingrese a **Inicio** y ubique el formulario de **Resoluciones y Lineamientos**.
2. Pulse **Seleccionar PDF**, elija un archivo en su equipo y confirme la selección. También puede arrastrar un PDF y soltarlo en la zona de carga.
3. Compruebe que la zona de carga muestre el nombre del archivo y su tamaño en bytes. Seleccione un único documento por publicación.
4. Complete **Nombre del documento** con una descripción clara, de hasta **200 caracteres**. Si el campo estaba vacío al seleccionar el PDF, se completa con el nombre del archivo sin la extensión; puede modificarlo.
5. Abra **Tipo** y elija **Resolución** o **Lineamiento**. La opción inicial es **Resolución**.
6. Revise el archivo, el nombre y el tipo antes de continuar. Puede pulsar nuevamente **Seleccionar PDF** para elegir otro archivo.
7. Pulse **Publicar documento** una sola vez y espere. Durante el envío, el botón muestra **Guardando...** y queda deshabilitado.
8. Confirme que aparezca **Documento publicado correctamente.** y revise el listado actualizado.

**Resultado esperado:** el documento queda disponible para consulta. El formulario se limpia, el tipo vuelve a **Resolución** y el listado se recarga desde la primera página. Si aparece un error, corrija lo indicado antes de intentar nuevamente.

![Figura 5. Archivo seleccionado y formulario listo para publicar.](capturas/03-publicar.png)

![Figura 6. Mensaje que confirma la publicación.](capturas/04-publicacion-exitosa.png)

## 8. Reemplazar un documento publicado

**Disponible para:** Administrador. **Requisito:** identificar el documento existente y preparar el nuevo PDF.

1. Busque el documento en el listado; cambie de página si es necesario.
2. Revise su nombre y, si necesita confirmar el contenido, abra la vista previa.
3. Pulse **Reemplazar** en esa misma fila.
4. Vuelva al formulario de carga, situado encima del listado. El sistema completa **Nombre del documento** y **Tipo** con los datos del documento elegido. El botón principal cambia a **Reemplazar documento** y aparece **Cancelar**.
5. Pulse **Seleccionar PDF** o arrastre el nuevo PDF a la zona de carga. El archivo anterior no se selecciona automáticamente: debe elegir uno nuevo.
6. Revise el nombre y el tipo; modifíquelos si corresponde. Compruebe que haya elegido la versión correcta del archivo.
7. Pulse **Reemplazar documento** y espere a que termine **Guardando...**.
8. Verifique el mensaje **Documento reemplazado correctamente.** y consulte nuevamente la vista previa del documento actualizado.

**Resultado esperado:** se actualiza el documento elegido. El formulario vuelve al modo de publicación y el listado se recarga desde la primera página. Este procedimiento reemplaza una entrada existente.

![Figura 7. Formulario en modo de reemplazo y opción Cancelar.](capturas/05-reemplazar.png)

### Cancelar un reemplazo

1. Antes de enviar el reemplazo, pulse **Cancelar**.
2. Verifique que se limpien el nombre y el archivo seleccionado y que el tipo vuelva a **Resolución**.
3. Compruebe que el botón principal vuelva a indicar **Publicar documento**.

**Resultado esperado:** se abandona la edición sin enviar el reemplazo. Mientras se está guardando, **Cancelar** permanece deshabilitado.

## 9. Utilizar los accesos rápidos

1. En Inicio, ubique el panel derecho: **Accesos administrativos** o **Mis tareas frecuentes**.
2. Lea el título de la tarjeta que corresponde a su tarea.
3. Pulse la tarjeta y espere a que se abra el módulo de destino.
4. Para volver, seleccione **Inicio** en el menú lateral.

| Perfil | Tarjeta | Destino y finalidad |
| --- | --- | --- |
| Administrador | Gestión de usuarios | Abre la gestión de cuentas de usuario. |
| Administrador | Asignación de registradores | Abre la vinculación de registradores y suplentes a magistrados. |
| Administrador | Reportes y anexos | Abre el módulo de reportes. |
| Usuario Registrador | Nuevo registro | Abre el registro de una ficha de valoración de méritos. |
| Usuario Registrador | Consulta | Abre la consulta de fichas por DNI, apellidos o nombres. |

**Resultado esperado:** se abre la función seleccionada cuando la cuenta tiene permiso. Los accesos son puntos de entrada; los procedimientos internos de esos módulos quedan fuera del alcance de este manual. Si al pulsar una tarjeta permanece en Inicio, solicite al administrador que revise las opciones autorizadas de su cuenta.

## 10. Menú de usuario y cierre de sesión

1. Pulse el área de su usuario o el icono de cuenta en la esquina superior derecha.
2. Para terminar su trabajo, seleccione **Cerrar sesión**.
3. Verifique que el sistema regrese a la pantalla de inicio de sesión.

**Resultado esperado:** la sesión se cierra y debe autenticarse nuevamente para ingresar.

![Figura 8. Menú de usuario accesible desde la cabecera.](capturas/06-menu-usuario.png)

El menú también ofrece **Cambiar contraseña**: abra la opción, complete **Contraseña actual**, **Nueva contraseña** y **Confirmar nueva contraseña**, y pulse **Cambiar**. La nueva contraseña y su confirmación deben coincidir; respete las validaciones que aparezcan en el formulario. Tras un cambio correcto, confirme el aviso e inicie sesión nuevamente con la nueva contraseña.

Si aparece el aviso **Atención** indicando que la sesión está por finalizar, seleccione **Continuar en la plataforma** para renovarla o **Salir** para terminar. Si aparece **Autorización Expirada**, confirme el aviso y vuelva a iniciar sesión.

## 11. Mensajes y solución de problemas

![Figura 9. Validación de un formulario incompleto.](capturas/02-validacion.png)

| Mensaje o situación | Qué debe hacer |
| --- | --- |
| Complete el nombre y el tipo del documento. | Revise los campos obligatorios del formulario y vuelva a intentar. |
| El nombre es obligatorio | Escriba el nombre del documento. |
| Debe seleccionar un archivo PDF. | Elija un PDF antes de publicar o reemplazar. |
| Solo se permiten archivos con extensión .pdf. | Seleccione un archivo PDF. Cambiar la extensión de otro formato no lo convierte en PDF. |
| El archivo debe ser de tipo PDF (application/pdf). | Genere o exporte el documento como PDF y selecciónelo nuevamente. |
| El archivo está vacío. | Revise el archivo y elija un PDF con contenido. |
| El archivo supera el tamaño máximo permitido (5.0 MB). | Reduzca el tamaño del PDF hasta el límite indicado en su pantalla. |
| Ocurrió un error al guardar el documento. | Revise la conexión y el listado antes de reintentar, para comprobar si la operación llegó a completarse. |
| Atención / No se pudo completar la operación con el servidor. | Lea y cierre el aviso. Revise su conexión y vuelva a ingresar a Inicio. Si persiste, contacte al soporte institucional. |
| Se informa un código de operación | Anote el código y el mensaje para comunicarlos a soporte. |
| La vista previa no abre o se cierra | Vuelva a intentarlo. Si usa el perfil registrador, pruebe Descargar y abra el archivo localmente. Si persiste, comuníquelo a soporte. |
| No encuentra el PDF descargado | Consulte el historial de descargas y la carpeta de destino configurada en su navegador. |
| No aparecen Publicar o Reemplazar | Verifique el perfil de la cabecera. Estas acciones corresponden al Administrador. |

Cuando la selección de un archivo es rechazada, el formulario queda sin archivo seleccionado. Corrija el problema y vuelva a seleccionar el PDF. No dé por terminada una publicación o un reemplazo hasta verificar el mensaje de éxito y el documento en el listado.

## 12. Verificación al terminar

1. Si publicó o reemplazó, compruebe el nombre y el tipo del documento en el listado.
2. Abra su vista previa y confirme que el contenido sea el correcto.
3. Si descargó, compruebe que el archivo se guardó y se puede abrir.
4. Cierre su sesión cuando termine de utilizar la plataforma.
