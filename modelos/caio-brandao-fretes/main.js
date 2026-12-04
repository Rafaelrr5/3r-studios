(function () {
  var base = "https://wa.me/5532988767327?text=Ol%C3%A1%21%20Vi%20o%20modelo%20de%20site%20Caio%20Brand%C3%A3o%20Fretes%20na%203R%20Studios%20e%20tenho%20interesse%20em%20fazer%20um%20pedido.";

  function msgFor(kind) {
    if (!kind || kind === "geral") {
      return "Olá, Caio! Vim pelo site e quero um orçamento.\n\nServiço: \nEndereço ou bairro: ";
    }
    return "Olá, Caio! Vim pelo site e quero um orçamento de " + kind.toLowerCase() + ".\n\nEndereço ou bairro: ";
  }

  document.querySelectorAll(".js-wa").forEach(function (a) {
    a.href = base;
    a.target = "_blank";
    a.rel = "noopener";
  });

  var form = document.getElementById("form-pedido");
  if (form) {
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var s = Array.prototype.map.call(form.querySelectorAll('input[name="s"]:checked'), function (i) { return i.value; });
      var end = form.end.value.trim();
      var dest = form.dest.value.trim();
      var obs = form.obs.value.trim();
      var t = "Olá, Caio! Vim pelo site e quero um orçamento.\n\n";
      t += "Serviço: " + (s.length ? s.join(", ") : "") + "\n";
      t += "Endereço ou bairro: " + end + "\n";
      if (dest) t += "Destino: " + dest + "\n";
      if (obs) t += "Detalhes: " + obs + "\n";
      t += "\nJá vou mandar as fotos.";
      window.open(base, "_blank", "noopener");
    });
  }

  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!reduce && "IntersectionObserver" in window) {
    document.documentElement.classList.add("js");
    var els = document.querySelectorAll(".sec-head, .menu-col, .vcard, .stop, .area-map, .form");
    els.forEach(function (el) { el.classList.add("rv"); });
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); }
      });
    }, { rootMargin: "0px 0px -8% 0px" });
    els.forEach(function (el) { io.observe(el); });
  }
})();
