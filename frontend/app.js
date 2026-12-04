
const form = document.getElementById("filters-form");
const dateFrom = document.getElementById("date-from");
const dateTo = document.getElementById("date-to");

const totalRevenue = document.getElementById("total-revenue");
const artistsCount = document.getElementById("artists-count");
const rankingBody = document.getElementById("ranking-body");
const statusText = document.getElementById("status");

const button = form.querySelector("button");

// Форматирование денег
function formatMoney(value) {
    return new Intl.NumberFormat("ru-RU").format(value) + " ₽";
}

// Получение следующего календарного дня
function nextDay(dateString) {
    const date = new Date(dateString + "T00:00:00Z");
    date.setUTCDate(date.getUTCDate() + 1);
    return date.toISOString().slice(0, 10);
}

// Очистка предыдущего результата
function clearResults() {
    rankingBody.replaceChildren();
    totalRevenue.textContent = "—";
    artistsCount.textContent = "—";
}

// Добавление строки рейтинга
function addRankingRow(position, artist, revenue, share) {
    const row = document.createElement("tr");

    const values = [
        position,
        artist,
        formatMoney(revenue),
        share.toFixed(2) + " %"
    ];

    values.forEach(value => {
        const cell = document.createElement("td");
        cell.textContent = value;
        row.appendChild(cell);
    });

    rankingBody.appendChild(row);
}

// Получение рейтинга артистов
async function loadRanking(from, to) {
    // Границы дат по московскому времени
    const params = new URLSearchParams({
        group_by: "artist",
        booked_from: from + "T00:00:00+03:00",
        booked_to: nextDay(to) + "T00:00:00+03:00"
    });

    const response = await fetch(
        "/api/v1/analytics/reservations?" + params.toString()
    );

    if (!response.ok) {
        throw new Error("Ошибка сервера: " + response.status);
    }

    const result = await response.json();

    if (!Array.isArray(result.data)) {
        throw new Error("Неверный формат ответа сервера");
    }

    const artists = result.data.map(item => {
        const revenue = Number(item.revenue_rub);

        if (!Number.isFinite(revenue) || revenue < 0) {
            throw new Error("Некорректные данные о выручке");
        }

        return {
            id: item.group_key,
            name: item.group_label,
            revenue: revenue
        };
    });

    // Сортировка по выручке: от большей к меньшей
    artists.sort((a, b) =>
        b.revenue - a.revenue ||
        String(a.id).localeCompare(String(b.id))
    );

    // Общая выручка всех артистов
    const total = artists.reduce(
        (sum, artist) => sum + artist.revenue, 0
    );

    // Отображение итогов
    totalRevenue.textContent = formatMoney(total);
    artistsCount.textContent = artists.length;

    if (artists.length === 0) {
        statusText.textContent =
            "За выбранный период бронирований не найдено.";
        return;
    }

    // Формирование таблицы рейтинга
    artists.forEach((artist, index) => {
        const share = total > 0
            ? artist.revenue / total * 100
            : 0;

        addRankingRow(
            index + 1,
            artist.name,
            artist.revenue,
            share
        );
    });

    statusText.textContent =
        "Рейтинг построен. Артисты отсортированы по выручке.";
}

// Обработка нажатия кнопки
form.addEventListener("submit", async function(event) {
    event.preventDefault();

    const from = dateFrom.value;
    const to = dateTo.value;

    clearResults();

    if (!from || !to) {
        statusText.textContent = "Укажите обе даты.";
        return;
    }

    if (from > to) {
        statusText.textContent =
            "Начальная дата не может быть позже конечной.";
        return;
    }

    button.disabled = true;
    statusText.textContent = "Загрузка данных...";

    try {
        await loadRanking(from, to);
    } catch (error) {
        console.error(error);
        clearResults();
        statusText.textContent =
            "Не удалось получить данные. Проверьте запуск сервера.";
    } finally {
        button.disabled = false;
    }
});
