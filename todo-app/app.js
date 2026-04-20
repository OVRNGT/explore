(function () {
  "use strict";

  const STORAGE_KEY = "easy-todo.items.v1";
  const FILTER_KEY = "easy-todo.filter.v1";

  const form = document.getElementById("todo-form");
  const input = document.getElementById("todo-input");
  const list = document.getElementById("todo-list");
  const counter = document.getElementById("counter");
  const clearBtn = document.getElementById("clear-completed");
  const filterBtns = document.querySelectorAll(".filter");

  let todos = loadTodos();
  let filter = loadFilter();

  function loadTodos() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      return [];
    }
  }

  function saveTodos() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(todos));
    } catch (e) {
      // ignore quota errors
    }
  }

  function loadFilter() {
    const saved = localStorage.getItem(FILTER_KEY);
    return ["all", "active", "completed"].includes(saved) ? saved : "all";
  }

  function saveFilter() {
    localStorage.setItem(FILTER_KEY, filter);
  }

  function uid() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }

  function addTodo(text) {
    const trimmed = text.trim();
    if (!trimmed) return;
    todos.unshift({ id: uid(), text: trimmed, done: false });
    saveTodos();
    render();
  }

  function toggleTodo(id) {
    const t = todos.find((x) => x.id === id);
    if (!t) return;
    t.done = !t.done;
    saveTodos();
    render();
  }

  function deleteTodo(id) {
    todos = todos.filter((x) => x.id !== id);
    saveTodos();
    render();
  }

  function clearCompleted() {
    todos = todos.filter((x) => !x.done);
    saveTodos();
    render();
  }

  function setFilter(next) {
    filter = next;
    saveFilter();
    render();
  }

  function visibleTodos() {
    if (filter === "active") return todos.filter((t) => !t.done);
    if (filter === "completed") return todos.filter((t) => t.done);
    return todos;
  }

  function render() {
    list.innerHTML = "";

    const visible = visibleTodos();
    if (visible.length === 0) {
      const empty = document.createElement("li");
      empty.className = "empty";
      empty.textContent =
        filter === "completed"
          ? "Nothing completed yet."
          : filter === "active"
          ? "All done. Great work!"
          : "No todos yet. Add one above.";
      list.appendChild(empty);
    } else {
      for (const t of visible) list.appendChild(renderItem(t));
    }

    const remaining = todos.filter((t) => !t.done).length;
    counter.textContent =
      remaining === 1 ? "1 item left" : `${remaining} items left`;

    clearBtn.disabled = !todos.some((t) => t.done);

    filterBtns.forEach((btn) => {
      const selected = btn.dataset.filter === filter;
      btn.setAttribute("aria-selected", selected ? "true" : "false");
    });
  }

  function renderItem(todo) {
    const li = document.createElement("li");
    li.className = "todo" + (todo.done ? " done" : "");
    li.dataset.id = todo.id;

    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = todo.done;
    checkbox.setAttribute("aria-label", "Mark as done");
    checkbox.addEventListener("change", () => toggleTodo(todo.id));

    const span = document.createElement("span");
    span.className = "text";
    span.textContent = todo.text;

    const del = document.createElement("button");
    del.className = "delete";
    del.type = "button";
    del.setAttribute("aria-label", "Delete todo");
    del.textContent = "\u00d7";
    del.addEventListener("click", () => deleteTodo(todo.id));

    li.append(checkbox, span, del);
    return li;
  }

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    addTodo(input.value);
    input.value = "";
    input.focus();
  });

  clearBtn.addEventListener("click", clearCompleted);

  filterBtns.forEach((btn) => {
    btn.addEventListener("click", () => setFilter(btn.dataset.filter));
  });

  render();
})();
