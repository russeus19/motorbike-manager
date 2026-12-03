import { tx } from "../i18n/index.js";
/**
 * The negotiation screen's dialogue bank — what the rider actually
 * says as a reaction to an offer, organized by their visible
 * personality (Ambicioso/Profesional/Tranquilo/Temperamental/
 * Trabajador — the exact same tag shown on their profile, see
 * riderPersonality in utils/marketAI.js) and which zone of the
 * thermometer the offer landed in (frio/dudoso/favorable).
 *
 * 5 personalities × 3 zones × 5 lines each = 75 lines total. Picked
 * with rotation (see pickNegotiationLine in utils/negotiationDialogue.js)
 * so the same line never repeats back-to-back within one conversation.
 */
export const NEGOTIATION_DIALOGUE = {
  Ambicioso: {
    frio: [
      tx("Con esto no llego ni para empezar a hablar. Busco un proyecto de verdad."),
      tx("¿Esto es en serio? Yo aspiro a mucho más."),
      tx("No he llegado hasta aquí para aceptar migajas."),
      tx("Si esto es lo mejor que tienes, ya sabes mi respuesta."),
      tx("Necesito sentir que voy a un sitio donde pueda ganar. Esto no me lo transmite."),
    ],
    dudoso: [
      tx("Me lo pensaré. Pero si quieres convencerme de verdad, sube la apuesta."),
      tx("No está mal, pero tampoco es lo que busco. Dame unos días."),
      tx("Hay algo aquí que me llama la atención, pero necesito verlo con calma."),
      tx("Podría ser el inicio de algo grande, o podría no ser nada. Lo miraré."),
      tx("Se acerca, pero todavía no me has convencido del todo."),
    ],
    favorable: [
      tx("¡Esto sí que es un proyecto a mi altura! Cuenta conmigo."),
      tx("Por fin alguien que entiende lo que valgo. Firmamos."),
      tx("Esto es justo lo que estaba esperando. Vamos a ganar juntos."),
      tx("Con esta oferta sobre la mesa, no hay nada que pensar."),
      tx("Me has convencido. Es hora de demostrar de qué soy capaz."),
    ],
  },
  Profesional: {
    frio: [
      tx("Los números no cuadran. No es una propuesta seria."),
      tx("Esta oferta está por debajo de mi valor de mercado."),
      tx("He revisado las condiciones y no me compensan."),
      tx("Entiendo la intención, pero el planteamiento económico no funciona."),
      tx("No es nada personal. Esto no es lo que necesito ahora mismo."),
    ],
    dudoso: [
      tx("Hay puntos interesantes, pero necesito estudiarlo con calma."),
      tx("Me gustaría revisar los detalles antes de decidir nada."),
      tx("No es un no, pero tampoco un sí. Déjame analizarlo."),
      tx("La propuesta tiene sentido en parte. Necesito tiempo."),
      tx("Voy a valorarlo con cabeza fría antes de responder."),
    ],
    favorable: [
      tx("Los términos son sólidos. Acepto."),
      tx("Esta propuesta tiene sentido en todos los aspectos. Adelante."),
      tx("He hecho mis cuentas, y esto funciona. Firmamos."),
      tx("Condiciones claras, oferta justa. No hay más que hablar."),
      tx("Esto es exactamente el tipo de acuerdo que buscaba."),
    ],
  },
  Tranquilo: {
    frio: [
      tx("Mm, no sé... no me acaba de convencer."),
      tx("No pasa nada, pero esto no es lo que buscaba."),
      tx("Prefiero esperar a algo que encaje mejor conmigo."),
      tx("No hay prisa por mi parte, y esto tampoco me la da a mí."),
      tx("Gracias por pensar en mí, pero no es lo que necesito."),
    ],
    dudoso: [
      tx("Déjame que le dé una vuelta con calma."),
      tx("No está mal. Lo pensaré sin agobios."),
      tx("Podría funcionar. Ya te digo algo más adelante."),
      tx("No tengo prisa por decidir, pero tampoco lo descarto."),
      tx("Vamos a ver cómo se siente esto dentro de unos días."),
    ],
    favorable: [
      tx("Sin estrés, esto me gusta. Adelante."),
      tx("Me quedo tranquilo con estas condiciones. Cuenta conmigo."),
      tx("Esto encaja bien conmigo, sin necesidad de darle más vueltas."),
      tx("No hacía falta convencerme mucho, pero lo has conseguido igual. Vamos."),
      tx("Con esta calma que transmite la oferta, digo que sí."),
    ],
  },
  Temperamental: {
    frio: [
      tx("¿En serio me traes esto? Ni de broma."),
      tx("Esto es una falta de respeto. Ni lo voy a considerar."),
      tx("No pienso perder el tiempo con una oferta así."),
      tx("¡Venga ya! Espero algo mejor la próxima vez."),
      tx("Con esto solo consigues que me enfade. Olvídalo."),
    ],
    dudoso: [
      tx("No sé qué pensar, la verdad. Dame un par de días."),
      tx("Me has pillado a medias. No sé si me convence."),
      tx("Tiene algo, pero no me acaba de cerrar del todo."),
      tx("Voy a dormirlo antes de decir nada más."),
      tx("Ahora mismo no sé qué decirte. Lo miro con calma."),
    ],
    favorable: [
      tx("¡Esto sí que me gusta! ¡Hecho!"),
      tx("Ahora hablamos el mismo idioma. ¡Vamos!"),
      tx("¡Por fin una oferta como Dios manda! Acepto."),
      tx("Esto sí que me hace ilusión. ¡Firmamos ya!"),
      tx("No hace falta que me convenzas más. ¡Estoy dentro!"),
    ],
  },
  Trabajador: {
    frio: [
      tx("No veo que esta oferta valore el esfuerzo que pongo cada fin de semana."),
      tx("Con esto no me siento respaldado para seguir dándolo todo."),
      tx("Necesito algo que reconozca el trabajo, y esto no lo hace."),
      tx("No es lo que esperaba tras tantos años currándomelo."),
      tx("Esto no está a la altura de lo que vengo demostrando."),
    ],
    dudoso: [
      tx("Voy a pensarlo con calma, sin prisas."),
      tx("Hay cosas que me gustan, otras que no tanto. Lo valoraré."),
      tx("Necesito ver si esto encaja con lo que quiero construir."),
      tx("Dame tiempo para meditarlo bien."),
      tx("No es un no, pero necesito reflexionarlo con cabeza."),
    ],
    favorable: [
      tx("Esto sí que reconoce el trabajo. Acepto encantado."),
      tx("Por fin una oferta que está a la altura del esfuerzo. Vamos allá."),
      tx("Se nota que valoráis lo que aporto. Cuenta conmigo."),
      tx("Esto es justo la recompensa que esperaba. Firmamos."),
      tx("Con esto sí que me siento respaldado. Adelante."),
    ],
  },
};

/** The selling team's own reactions to a release-fee offer — simpler
 * than the rider's bank (no personality split, just the three zones),
 * since this is a team weighing a business decision, not a person
 * weighing a career move. */
export const TEAM_NEGOTIATION_DIALOGUE = {
  frio: [
    tx("Esa cantidad ni se acerca a lo que vale para nosotros."),
    tx("No vamos a dejarlo marchar por eso. Ni de lejos."),
    tx("Esta oferta no es seria. La rechazamos."),
    tx("Contamos con él para el proyecto — no está en venta por ese precio."),
    tx("Con esa cifra sobre la mesa, no hay nada que negociar."),
  ],
  dudoso: [
    tx("Es una cifra interesante. Nos lo pensaremos."),
    tx("Tenemos que valorarlo con calma antes de responder."),
    tx("No es un no, pero necesitamos estudiarlo bien."),
    tx("Lo trataremos internamente y os contestamos en el próximo Gran Premio."),
    tx("Hay margen para hablar, pero no podemos decidir todavía."),
  ],
  favorable: [
    tx("Es una oferta que no podemos rechazar. Adelante."),
    tx("Con esa compensación, aceptamos dejarlo salir."),
    tx("Es un buen acuerdo para las dos partes. Trato hecho."),
    tx("Esa cifra compensa de sobra su marcha. Aceptado."),
    tx("No hay motivo para negarnos con esa oferta sobre la mesa."),
  ],
};
