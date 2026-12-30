/* MIT. CSV Workbench; powered by the PapaParse source in this repository. */
(() => {
  "use strict";
  const $ = (selector) => document.querySelector(selector);
  const core = window.CSVCore;
  const state = {
    data: null,
    original: null,
    raw: "",
    bytes: null,
    name: "",
    demo: false,
    dirty: false,
    page: 1,
    size: 25,
    sortColumn: -1,
    direction: 1,
    filtered: [],
    options: { delimiter: "", header: true, encoding: "utf-8" },
  };
  let toastTimer;
  const number = (value) =>
    Number.isFinite(value)
      ? new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 2 }).format(
          value,
        )
      : "Vượt miền số";
  const fileSize = (value) =>
    value < 1024
      ? value + " B"
      : value < 1024 * 1024
        ? (value / 1024).toFixed(1) + " KB"
        : (value / 1024 / 1024).toFixed(1) + " MB";
  const separator = (value) => (value === "tab" ? "\t" : value);
  function readOptions() {
    return {
      delimiter: separator($("#delimiter").value),
      header: $("#has-header").checked,
      encoding: $("#encoding").value,
    };
  }
  function toast(message) {
    $("#toast").textContent = message;
    $("#toast").hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => ($("#toast").hidden = true), 4000);
  }
  function showError(message) {
    $("#error").textContent =
      message + (state.data ? " Bảng đang mở vẫn được giữ nguyên." : "");
    $("#error").hidden = false;
  }
  function cloneData(data) {
    return {
      ...data,
      fields: [...data.fields],
      rows: data.rows.map((row) => [...row]),
    };
  }
  function loadText(text, name, { demo = false, bytes = null } = {}) {
    try {
      const options = readOptions();
      const data = core.parse(Papa, text, options);
      Object.assign(state, {
        data,
        original: cloneData(data),
        raw: text,
        name,
        demo,
        bytes,
        dirty: false,
        page: 1,
        sortColumn: -1,
        direction: 1,
        options,
      });
      $("#error").hidden = true;
      $("#search").value = "";
      refreshColumns();
      renderAll();
      return true;
    } catch (error) {
      showError(error.message);
      return false;
    }
  }
  function decode(bytes, encoding) {
    return new TextDecoder(encoding).decode(bytes);
  }
  async function openFile(file) {
    if (!file) return;
    if (file.size > core.MAX_BYTES) {
      showError("Tệp vượt quá giới hạn 10 MB.");
      return;
    }
    if (!/\.(csv|tsv|txt)$/i.test(file.name)) {
      showError("Vui lòng mở file .csv, .tsv hoặc .txt.");
      return;
    }
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      if (bytes[0] === 239 && bytes[1] === 187 && bytes[2] === 191)
        $("#encoding").value = "utf-8";
      if (bytes[0] === 255 && bytes[1] === 254)
        $("#encoding").value = "utf-16le";
      if (bytes[0] === 254 && bytes[1] === 255)
        $("#encoding").value = "utf-16be";
      if (loadText(decode(bytes, $("#encoding").value), file.name, { bytes }))
        toast("Đã mở " + file.name);
    } catch (error) {
      showError("Không thể đọc tệp: " + error.message);
    }
  }
  function refreshColumns() {
    const fields = state.data?.fields || [];
    const search = $("#search-column");
    const profile = $("#profile-column");
    search.replaceChildren(new Option("Tất cả các cột", "-1"));
    profile.replaceChildren();
    fields.forEach((field, index) => {
      search.add(new Option(field, index));
      profile.add(new Option(field, index));
    });
    profile.value = fields.length > 2 ? "2" : "0";
  }
  function renderSummary() {
    const data = state.data;
    const stats = data ? core.summary(data.rows) : { empty: 0, duplicates: 0 };
    $("#row-count").textContent = number(data?.rows.length || 0);
    $("#column-count").textContent = number(data?.fields.length || 0);
    $("#empty-count").textContent = number(stats.empty);
    $("#duplicate-count").textContent = number(stats.duplicates);
    const cells = data ? data.rows.length * data.fields.length : 0;
    $("#empty-percent").textContent =
      (cells ? ((100 * stats.empty) / cells).toFixed(1) : "0") + "% tổng số ô";
    $("#file-name").textContent = state.name || "Chưa mở dữ liệu";
    const delimiter =
      data?.delimiter === "\t"
        ? "Tab"
        : data?.delimiter === ";"
          ? "Chấm phẩy"
          : data?.delimiter === "|"
            ? "Dấu gạch"
            : "Dấu phẩy";
    $("#file-detail").textContent = data
      ? fileSize(
          state.bytes
            ? state.bytes.byteLength
            : new TextEncoder().encode(state.raw).byteLength,
        ) +
        " · " +
        state.options.encoding.toUpperCase() +
        " · " +
        delimiter +
        (state.dirty ? " · Đã làm sạch" : "")
      : "Kéo một file CSV vào đây để bắt đầu";
    $("#demo-badge").hidden = !state.demo;
    $("#restore-original").disabled = !state.dirty;
    $("#nav-count").textContent = data ? "1" : "0";
    $("#open-clean").disabled = !data;
    $("#open-export").disabled = !data;
    const notices = [];
    if (data?.renamed) notices.push(data.renamed + " cột đã có tên duy nhất");
    if (data?.uneven) notices.push(data.uneven + " dòng đã bù ô trống");
    $("#data-notice").textContent = notices.join(" · ");
  }
  function visibleRows() {
    return state.data
      ? core.filterSort(state.data.rows, {
          query: $("#search").value,
          column: Number($("#search-column").value),
          sortColumn: state.sortColumn,
          direction: state.direction,
        })
      : [];
  }
  function renderTable() {
    const head = $("#table-head");
    const body = $("#table-body");
    head.replaceChildren();
    body.replaceChildren();
    const data = state.data;
    state.filtered = visibleRows();
    const pages = Math.max(1, Math.ceil(state.filtered.length / state.size));
    state.page = Math.max(1, Math.min(state.page, pages));
    $("#empty-state").hidden = Boolean(data);
    $("#data-table").hidden = !data;
    if (data) {
      const header = document.createElement("tr");
      const rowNumber = document.createElement("th");
      rowNumber.textContent = "#";
      rowNumber.className = "row-number";
      header.append(rowNumber);
      data.fields.forEach((field, index) => {
        const th = document.createElement("th");
        th.scope = "col";
        const button = document.createElement("button");
        button.textContent = field;
        button.title = "Sắp xếp theo " + field;
        const sort = document.createElement("span");
        sort.textContent =
          state.sortColumn === index
            ? state.direction === 1
              ? " ↑"
              : " ↓"
            : " ↕";
        button.append(sort);
        th.setAttribute(
          "aria-sort",
          state.sortColumn === index
            ? state.direction === 1
              ? "ascending"
              : "descending"
            : "none",
        );
        button.addEventListener("click", () => {
          state.direction = state.sortColumn === index ? -state.direction : 1;
          state.sortColumn = index;
          state.page = 1;
          renderTable();
        });
        th.append(button);
        header.append(th);
      });
      head.append(header);
      const start = (state.page - 1) * state.size;
      state.filtered.slice(start, start + state.size).forEach((row, index) => {
        const tr = document.createElement("tr");
        const count = document.createElement("td");
        count.textContent = start + index + 1;
        count.className = "row-number";
        tr.append(count);
        row.forEach((value) => {
          const td = document.createElement("td");
          td.textContent = value || "—";
          td.title = value;
          if (!value.trim()) td.className = "empty-cell";
          if (
            ["Đã giao", "Đang xử lý", "Đang giao", "Đã hủy"].includes(value)
          ) {
            const badge = document.createElement("span");
            badge.className =
              "status-pill " +
              (value === "Đã giao"
                ? "complete"
                : value === "Đã hủy"
                  ? "cancelled"
                  : "pending");
            badge.textContent = value;
            td.replaceChildren(badge);
          }
          tr.append(td);
        });
        body.append(tr);
      });
      if (!state.filtered.length) {
        const tr = document.createElement("tr");
        const td = document.createElement("td");
        td.colSpan = data.fields.length + 1;
        td.className = "no-results";
        td.textContent = "Không có dòng nào khớp bộ lọc. Hãy thử từ khóa khác.";
        tr.append(td);
        body.append(tr);
      }
    }
    const first = state.filtered.length ? (state.page - 1) * state.size + 1 : 0;
    const last = Math.min(state.page * state.size, state.filtered.length);
    $("#result-count").textContent =
      number(first) +
      "–" +
      number(last) +
      " / " +
      number(state.filtered.length) +
      " dòng" +
      (data && state.filtered.length !== data.rows.length ? " sau lọc" : "");
    $("#page-label").textContent = state.page + " / " + pages;
    $("#previous-page").disabled = state.page <= 1;
    $("#next-page").disabled = state.page >= pages;
    renderProfile();
  }
  function renderProfile() {
    const stats = $("#profile-stats");
    const frequent = $("#frequencies");
    stats.replaceChildren();
    frequent.replaceChildren();
    if (!state.data) {
      $("#profile-type").textContent = "Chưa có dữ liệu";
      return;
    }
    const index = Math.max(0, Number($("#profile-column").value));
    const profile = core.profile(state.filtered, index);
    $("#profile-type").textContent = profile.type;
    const values = [
      ["Có dữ liệu", profile.filled],
      ["Ô trống", profile.empty],
      ["Giá trị khác nhau", profile.unique],
    ];
    if (profile.type === "Số")
      values.push(
        ["Nhỏ nhất", profile.min],
        ["Lớn nhất", profile.max],
        ["Tổng", profile.sum],
        ["Trung bình", profile.average],
      );
    values.forEach(([label, value]) => {
      const dt = document.createElement("dt");
      dt.textContent = label;
      const dd = document.createElement("dd");
      dd.textContent = number(value);
      stats.append(dt, dd);
    });
    profile.frequent.forEach(([value, count]) => {
      const item = document.createElement("div");
      item.className = "frequency";
      const label = document.createElement("div");
      const name = document.createElement("span");
      name.textContent = value;
      name.title = value;
      const total = document.createElement("b");
      total.textContent = number(count);
      label.append(name, total);
      const bar = document.createElement("div");
      bar.className = "frequency-track";
      const fill = document.createElement("i");
      fill.style.width = (100 * count) / Math.max(1, profile.filled) + "%";
      bar.append(fill);
      item.append(label, bar);
      frequent.append(item);
    });
    if (!profile.frequent.length)
      frequent.textContent = "Chưa có giá trị để thống kê.";
  }
  function renderAll() {
    renderSummary();
    renderTable();
  }
  function sample() {
    $("#delimiter").value = "";
    $("#has-header").checked = true;
    $("#encoding").value = "utf-8";
    const fields = [
      "Mã đơn",
      "Sản phẩm",
      "Danh mục",
      "Số lượng",
      "Đơn giá",
      "Thành phố",
      "Trạng thái",
    ];
    const products = [
      ["Cà phê Arabica", "Đồ uống", "185000"],
      ["Trà hoa cúc", "Đồ uống", "92000"],
      ["Sổ tay giấy kraft", "Văn phòng", "65000"],
      ["Túi vải canvas", "Phụ kiện", "89000"],
      ["Nến thơm gỗ thông", "Nhà cửa", "159000"],
      ["Bình nước thủy tinh", "Nhà cửa", "125000"],
      ["Bút máy xanh rêu", "Văn phòng", "240000"],
      ["Trà ô long", "Đồ uống", "135000"],
    ];
    const cities = ["Quy Nhơn", "Đà Nẵng", "Hà Nội", "TP. Hồ Chí Minh", "Huế"];
    const statuses = [
      "Đã giao",
      "Đang giao",
      "Đã giao",
      "Đang xử lý",
      "Đã giao",
      "Đã hủy",
    ];
    const rows = Array.from({ length: 48 }, (_, index) => {
      const item = products[index % products.length];
      return [
        "DH-" + String(index + 1).padStart(4, "0"),
        item[0],
        item[1],
        String((index % 5) + 1),
        item[2],
        index === 7 || index === 23 ? "" : cities[index % cities.length],
        statuses[index % statuses.length],
      ];
    });
    rows.push([...rows[3]], [...rows[10]]);
    loadText(Papa.unparse({ fields, data: rows }), "don-hang-mau.csv", {
      demo: true,
    });
  }
  $("#open-file").addEventListener("click", () => $("#file-input").click());
  $("#file-input").addEventListener("change", (event) => {
    const file = event.target.files[0];
    event.target.value = "";
    openFile(file);
  });
  const pasteError = document.createElement("p");
  pasteError.className = "dialog-error";
  pasteError.hidden = true;
  pasteError.setAttribute("role", "alert");
  $("#paste-input").insertAdjacentElement("afterend", pasteError);
  $("#open-paste").addEventListener("click", () => {
    pasteError.hidden = true;
    $("#paste-dialog").showModal();
  });
  $("#load-paste").addEventListener("click", () => {
    if (loadText($("#paste-input").value, "du-lieu-da-dan.csv"))
      $("#paste-dialog").close();
    else {
      pasteError.textContent = $("#error").textContent;
      pasteError.hidden = false;
    }
  });
  $("#open-sample").addEventListener("click", sample);
  $("#empty-sample").addEventListener("click", sample);
  $("#open-guide").addEventListener("click", () =>
    $("#guide-dialog").showModal(),
  );
  $("#nav-data").addEventListener("click", () => $("#search").focus());
  $("#search").addEventListener("input", () => {
    state.page = 1;
    renderTable();
  });
  $("#search-column").addEventListener("change", () => {
    state.page = 1;
    renderTable();
  });
  $("#profile-column").addEventListener("change", renderProfile);
  $("#page-size").addEventListener("change", (event) => {
    state.size = Number(event.target.value);
    state.page = 1;
    renderTable();
  });
  $("#previous-page").addEventListener("click", () => {
    state.page--;
    renderTable();
  });
  $("#next-page").addEventListener("click", () => {
    state.page++;
    renderTable();
  });
  function reparse() {
    if (!state.data) return;
    if (
      state.dirty &&
      !confirm(
        "Đổi cách đọc sẽ đọc lại tệp gốc và bỏ các bước làm sạch hiện tại. Tiếp tục?",
      )
    ) {
      $("#delimiter").value =
        state.options.delimiter === "\t" ? "tab" : state.options.delimiter;
      $("#has-header").checked = state.options.header;
      $("#encoding").value = state.options.encoding;
      return;
    }
    try {
      const raw = state.bytes
        ? decode(state.bytes, $("#encoding").value)
        : state.raw;
      loadText(raw, state.name, { bytes: state.bytes, demo: state.demo });
    } catch (error) {
      showError(error.message);
    }
  }
  ["#delimiter", "#has-header", "#encoding"].forEach((selector) =>
    $(selector).addEventListener("change", reparse),
  );
  $("#open-clean").addEventListener("click", () => {
    if (state.data) $("#clean-dialog").showModal();
  });
  $("#apply-clean").addEventListener("click", () => {
    if (!state.data) return;
    const before = state.data.rows.length;
    state.data.rows = core.clean(state.data.rows, {
      trim: $("#clean-trim").checked,
      deduplicate: $("#clean-duplicates").checked,
      removeEmpty: $("#clean-empty").checked,
    });
    state.dirty = true;
    state.page = 1;
    renderAll();
    $("#clean-dialog").close();
    toast("Đã làm sạch · loại " + (before - state.data.rows.length) + " dòng");
  });
  $("#restore-original").addEventListener("click", () => {
    if (!state.original) return;
    state.data = cloneData(state.original);
    state.dirty = false;
    state.page = 1;
    renderAll();
    toast("Đã khôi phục dữ liệu gốc");
  });
  $("#clear-data").addEventListener("click", () => {
    Object.assign(state, {
      data: null,
      original: null,
      raw: "",
      bytes: null,
      name: "",
      demo: false,
      dirty: false,
      filtered: [],
    });
    $("#error").hidden = true;
    $("#search").value = "";
    refreshColumns();
    renderAll();
  });
  $("#open-profile").addEventListener("click", () =>
    $("#profile-panel").classList.add("open"),
  );
  $("#close-profile").addEventListener("click", () =>
    $("#profile-panel").classList.remove("open"),
  );
  $("#open-export").addEventListener("click", () => {
    if (!state.data) return;
    $("#export-name").value =
      state.name.replace(/\.(csv|tsv|txt)$/i, "") + "-ket-qua";
    $("#export-description").textContent =
      number(state.filtered.length) +
      " dòng × " +
      number(state.data.fields.length) +
      " cột, theo bộ lọc và thứ tự hiện tại.";
    $("#export-delimiter").value =
      state.data.delimiter === "\t" ? "tab" : state.data.delimiter;
    $("#export-dialog").showModal();
  });
  $("#export-format").addEventListener(
    "change",
    (event) => ($("#csv-options").hidden = event.target.value !== "csv"),
  );
  $("#download-data").addEventListener("click", () => {
    if (!state.data) return;
    const format = $("#export-format").value;
    let content;
    let mime;
    if (format === "json") {
      content = JSON.stringify(
        core.toObjects(state.data.fields, state.filtered),
        null,
        2,
      );
      mime = "application/json;charset=utf-8";
    } else {
      content =
        ($("#export-bom").checked ? "\uFEFF" : "") +
        Papa.unparse(
          { fields: state.data.fields, data: state.filtered },
          {
            delimiter: separator($("#export-delimiter").value),
            newline: "\r\n",
            escapeFormulae: $("#export-safe").checked,
          },
        );
      mime = "text/csv;charset=utf-8";
    }
    const name =
      ($("#export-name").value || "du-lieu")
        .replace(/\.(csv|json)$/i, "")
        .replace(/[^\p{L}\p{N}._ -]/gu, "-")
        .replace(/[. ]+$/g, "")
        .slice(0, 100) || "du-lieu";
    const url = URL.createObjectURL(new Blob([content], { type: mime }));
    const link = document.createElement("a");
    link.href = url;
    link.download = name + "." + format;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    $("#export-dialog").close();
    toast("Đã xuất " + number(state.filtered.length) + " dòng dữ liệu");
  });
  const zone = $("#drop-zone");
  let dragDepth = 0;
  zone.addEventListener("dragenter", (event) => {
    event.preventDefault();
    dragDepth++;
    zone.classList.add("dragging");
  });
  zone.addEventListener("dragover", (event) => event.preventDefault());
  zone.addEventListener("dragleave", () => {
    if (--dragDepth <= 0) zone.classList.remove("dragging");
  });
  zone.addEventListener("drop", (event) => {
    event.preventDefault();
    dragDepth = 0;
    zone.classList.remove("dragging");
    openFile(event.dataTransfer.files[0]);
  });
  document.addEventListener("keydown", (event) => {
    if (
      event.key === "/" &&
      !["INPUT", "TEXTAREA", "SELECT"].includes(
        document.activeElement.tagName,
      ) &&
      !document.querySelector("dialog[open]")
    ) {
      event.preventDefault();
      $("#search").focus();
    }
    if (event.key === "Escape") $("#profile-panel").classList.remove("open");
  });
  $("#encoding").add(new Option("UTF-16 BE", "utf-16be"));
  sample();
})();
