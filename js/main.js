// Mobile navigation toggle
(function () {
  var toggle = document.querySelector(".nav-toggle");
  var links = document.querySelector(".nav-links");
  if (!toggle || !links) return;

  toggle.addEventListener("click", function () {
    toggle.classList.toggle("open");
    links.classList.toggle("open");
  });

  // Close menu when a link is clicked (mobile)
  links.querySelectorAll("a").forEach(function (link) {
    link.addEventListener("click", function () {
      toggle.classList.remove("open");
      links.classList.remove("open");
    });
  });
})();

// Contact form — saves submissions to the "contacts" table in Supabase
(function () {
  var SUPABASE_URL = "https://reqpngtgybqlddmfycvw.supabase.co";
  var SUPABASE_KEY = "sb_publishable_Y3ygubt3Zf-LLLv0V876sw_JU5eDdlN";

  var form = document.querySelector(".contact-form");
  if (!form) return;

  var note = form.querySelector(".form-success");
  var button = form.querySelector('button[type="submit"]');

  function showNote(text, isError) {
    if (!note) return;
    note.style.display = "block";
    note.textContent = text;
    note.classList.toggle("error", !!isError);
  }

  function hideNote() {
    if (!note) return;
    note.style.display = "none";
    note.classList.remove("error");
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();

    var payload = {
      name: form.elements.name.value.trim(),
      email: form.elements.email.value.trim(),
      message: form.elements.message.value.trim()
    };

    if (!payload.name || !payload.email || !payload.message) {
      showNote("Please fill in your name, email, and message.", true);
      return;
    }

    if (button) {
      button.disabled = true;
      button.textContent = "Sending...";
    }
    hideNote();

    fetch(SUPABASE_URL + "/rest/v1/contacts", {
      method: "POST",
      headers: {
        apikey: SUPABASE_KEY,
        Authorization: "Bearer " + SUPABASE_KEY,
        "Content-Type": "application/json",
        Prefer: "return=minimal"
      },
      body: JSON.stringify(payload)
    })
      .then(function (res) {
        if (!res.ok) throw new Error("Request failed with status " + res.status);
        showNote("Thanks for reaching out! I'll get back to you soon.");
        form.reset();
        setTimeout(hideNote, 5000);
      })
      .catch(function () {
        showNote("Sorry, something went wrong. Please try again or email me directly.", true);
      })
      .finally(function () {
        if (button) {
          button.disabled = false;
          button.textContent = "Send message";
        }
      });
  });
})();

// Highlight active nav link based on current page
(function () {
  var path = window.location.pathname.split("/").pop() || "index.html";
  document.querySelectorAll(".nav-links a").forEach(function (link) {
    var href = link.getAttribute("href");
    if (href === path) link.classList.add("active");
  });
})();
