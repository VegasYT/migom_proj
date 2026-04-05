# Инструкция для клиентов (мобильные приложения, веб)

## Оглавление

1. [Базовый URL и окружение](#1-базовый-url-и-окружение)
2. [Аутентификация](#2-аутентификация)
3. [Роли пользователей](#3-роли-пользователей)
4. [Обработка ошибок](#4-обработка-ошибок)
5. [API — покупатель](#5-api--покупатель)
6. [API — владелец компании](#6-api--владелец-компании)
7. [API — менеджер точки](#7-api--менеджер-точки)
8. [API — курьер](#8-api--курьер)
9. [API — публичное (без авторизации)](#9-api--публичное-без-авторизации)
10. [WebSocket — реальное время](#10-websocket--реальное-время)
11. [Swagger-документация](#11-swagger-документация)

---

## 1. Базовый URL и окружение

Все запросы идут через единый API Gateway (Nginx):

```
http://<host>/api/v1/...
```

При локальной разработке: `http://localhost/api/v1/...`

---

## 2. Аутентификация

### Регистрация

```http
POST /api/v1/auth/register
Content-Type: application/json

{
  "email": "user@example.com",
  "password": "минимум8символов",
  "full_name": "Иван Иванов",
  "phone": "+79001234567",  // опционально
  "role_id": 1              // 1=customer, 2=owner, 3=courier, 4=outlet_manager
}
```

Список доступных ролей: `GET /api/v1/auth/roles`

### Вход

```http
POST /api/v1/auth/login
Content-Type: application/json

{
  "email": "user@example.com",
  "password": "mypassword"
}
```

**Ответ (оба метода):**
```json
{
  "access_token": "eyJ...",
  "refresh_token": "eyJ...",
  "token_type": "bearer"
}
```

### Использование токена

Все защищённые запросы требуют заголовок:
```
Authorization: Bearer <access_token>
```

### Обновление токена

Access-токен истекает. Когда получаете `401` — обновите его:

```http
POST /api/v1/auth/refresh
Content-Type: application/json

{
  "refresh_token": "eyJ..."
}
```

Ответ — новая пара токенов.

### Выход

```http
POST /api/v1/auth/logout
Authorization: Bearer <access_token>
```

Токены stateless — logout только на стороне клиента (удалите токены из хранилища).

---

## 3. Роли пользователей

| role_id | Название | Кто |
|---------|----------|-----|
| 1 | `customer` | Покупатель |
| 2 | `owner` | Владелец компании/ресторана |
| 3 | `courier` | Курьер |
| 4 | `outlet_manager` | Менеджер торговой точки |
| — | `moderator` | Модератор (создаётся вручную через БД) |

---

## 4. Обработка ошибок

Все ошибки возвращают JSON:

```json
{
  "detail": "Описание ошибки"
}
```

| HTTP-код | Значение |
|----------|----------|
| `400` | Ошибка валидации или бизнес-логики |
| `401` | Не авторизован или токен истёк |
| `403` | Нет доступа (недостаточно прав) |
| `404` | Ресурс не найден |
| `409` | Конфликт (например, email уже занят) |
| `422` | Неверный формат данных запроса |

---

## 5. API — покупатель

> Все запросы требуют `Authorization: Bearer <token>` с ролью `customer`

### Профиль

```http
GET  /api/v1/users/me                  // получить профиль
PATCH /api/v1/users/me                 // обновить имя, телефон
POST /api/v1/users/me/avatar           // загрузить аватар (multipart/form-data, поле: file)
POST /api/v1/users/me/change-password  // сменить пароль
```

### Адреса доставки

```http
GET    /api/v1/customers/me/addresses
POST   /api/v1/customers/me/addresses
PATCH  /api/v1/customers/me/addresses/{address_id}
DELETE /api/v1/customers/me/addresses/{address_id}
```

Тело для создания/обновления:
```json
{
  "label": "Дом",
  "address": "ул. Ленина, 1",
  "entrance": 2,
  "floor": 5,
  "apartment": "42",
  "intercom": "1234",
  "latitude": 55.751244,    // координаты обязательны для заказа с доставкой
  "longitude": 37.618423
}
```

### Способы оплаты

```http
GET    /api/v1/customers/me/payment-methods
POST   /api/v1/customers/me/payment-methods
PATCH  /api/v1/customers/me/payment-methods/{method_id}
DELETE /api/v1/customers/me/payment-methods/{method_id}
```

```json
{
  "type": "card",       // card | cash | sbp
  "title": "Visa *4242"
}
```

### Каталог и меню

```http
// Список всех активных компаний
GET /api/v1/companies?offset=0&limit=20

// Полное меню компании (все категории и товары)
GET /api/v1/companies/{company_id}/menu

// Меню конкретной точки (только доступные товары)
GET /api/v1/outlets/{outlet_id}/menu

// Список точек компании
GET /api/v1/companies/{company_id}/outlets
```

### Корзина

Корзины автоматически разделяются по компаниям — можно иметь несколько одновременно.

```http
GET  /api/v1/cart                      // все корзины (по всем компаниям)
GET  /api/v1/cart/{company_id}         // корзина конкретной компании
POST /api/v1/cart/items                // добавить товар
PATCH /api/v1/cart/items/{item_id}     // изменить количество
DELETE /api/v1/cart/items/{item_id}    // удалить позицию
DELETE /api/v1/cart/{company_id}       // очистить корзину компании
DELETE /api/v1/cart                    // очистить все корзины
```

Добавление товара — компания определяется автоматически по товару:
```json
{
  "catalog_item_id": 5,
  "quantity": 2
}
```

Ответ `AllCartsResponse`:
```json
{
  "carts": [
    {
      "company_id": 1,
      "items": [
        {
          "id": 10,
          "catalog_item_id": 5,
          "company_id": 1,
          "name": "Пицца Маргарита",
          "price": "590.00",
          "quantity": 2,
          "subtotal": "1180.00",
          "added_at": "2026-04-05T10:00:00Z"
        }
      ],
      "total": "1180.00"
    }
  ],
  "grand_total": "1180.00"
}
```

### Заказы

```http
// Оформить заказ из корзины
POST /api/v1/orders
```

```json
{
  "outlet_id": 3,
  "delivery_type": "delivery",        // delivery | pickup
  "customer_payment_method_id": 1,
  "customer_address_id": 2,           // обязателен для delivery (адрес должен иметь координаты)
  "comment": "Без лука",
  "leave_at_door": false
}
```

> Для `delivery_type: "pickup"` поле `customer_address_id` не нужно.

**Стоимость доставки** рассчитывается автоматически при создании заказа:
- До 2 км — базовая цена точки (`delivery_fee`)
- Свыше 2 км — `delivery_fee + (расстояние_км − 2) × 25 ₽`
- Свыше 8 км — заказ с доставкой невозможен (ошибка `400`)

```http
GET  /api/v1/orders                        // история заказов (?offset=0&limit=20)
GET  /api/v1/orders/{order_id}             // детали заказа
POST /api/v1/orders/{order_id}/cancel      // отменить заказ (только из статуса new)
POST /api/v1/orders/{order_id}/confirm     // подтвердить получение доставки (delivered → received)
POST /api/v1/orders/{order_id}/receive     // подтвердить самовывоз (ready_for_pickup → received)
```

**Статусы заказа:**

```
// Доставка:
new → assigned → assembling → ready_for_pickup → in_delivery → delivered → received
                                                               (курьер)    (покупатель)

// Самовывоз:
new → assembling → ready_for_pickup → received
                                      (покупатель)

// Отмена возможна из любого незавершённого статуса
```

### Отзывы

```http
GET  /api/v1/reviews?company_id=1          // отзывы компании
POST /api/v1/reviews                       // оставить отзыв
```

```json
{
  "company_id": 1,
  "order_id": 42,
  "rating": 5,
  "comment": "Всё отлично!"
}
```

### Уведомления

```http
GET  /api/v1/notifications                 // список уведомлений
POST /api/v1/notifications/read-all        // отметить все как прочитанные
POST /api/v1/notifications/{id}/read       // отметить одно как прочитанное
```

### Промо-баннеры и скидки

```http
GET /api/v1/promo-banners                  // активные промо-баннеры
GET /api/v1/discounts?company_id=1         // скидки компании
GET /api/v1/promo-codes/{code}             // получить промо-код по коду
```

---

## 6. API — владелец компании

> Роль `owner`

### Компании

```http
POST   /api/v1/companies               // создать компанию
GET    /api/v1/companies/my            // мои компании
PATCH  /api/v1/companies/{id}          // обновить
DELETE /api/v1/companies/{id}          // удалить
```

### Торговые точки

```http
GET    /api/v1/companies/{company_id}/outlets
POST   /api/v1/companies/{company_id}/outlets
PATCH  /api/v1/outlets/{outlet_id}
DELETE /api/v1/outlets/{outlet_id}
```

### Менеджеры точек

```http
GET    /api/v1/outlets/{outlet_id}/managers          // список менеджеров
POST   /api/v1/outlets/{outlet_id}/managers          // добавить менеджера по email
DELETE /api/v1/outlets/{outlet_id}/managers/{user_id}// удалить менеджера
```

Добавление менеджера (пользователь должен быть зарегистрирован с ролью `outlet_manager`):
```json
{ "email": "manager@example.com" }
```

### Каталог

```http
GET    /api/v1/categories                            // активные категории
POST   /api/v1/categories                            // создать категорию
PATCH  /api/v1/categories/{id}
DELETE /api/v1/categories/{id}

POST   /api/v1/companies/{company_id}/items          // добавить товар
PATCH  /api/v1/companies/{company_id}/items/{id}     // обновить товар
DELETE /api/v1/companies/{company_id}/items/{id}     // удалить товар
POST   /api/v1/companies/{company_id}/items/{id}/photo // загрузить фото товара
```

### Наличие товаров на точке

```http
// Все товары с остатками
GET /api/v1/outlets/{outlet_id}/items/availability

// Установить доступность и остаток
PATCH /api/v1/outlets/{outlet_id}/items/{item_id}/availability
```
```json
{
  "is_available": true,
  "stock_count": 15      // null — не отслеживаем, 0 — нет в наличии
}
```

### Заказы точки

```http
GET  /api/v1/outlet/orders                          // входящие заказы
     ?status=new&sort_by=created_at&sort_order=desc
     &date_from=2026-04-01T00:00:00&date_to=2026-04-05T23:59:59

POST /api/v1/outlet/orders/{id}/assemble  // начать сборку (delivery: assigned→assembling, pickup: new→assembling)
POST /api/v1/outlet/orders/{id}/ready     // готов к выдаче (assembling → ready_for_pickup)
POST /api/v1/outlet/orders/{id}/cancel    // отменить заказ
```

**Параметры фильтрации заказов:**

| Параметр | Значения |
|----------|----------|
| `status` | `new`, `assigned`, `assembling`, `ready_for_pickup`, `in_delivery`, `delivered`, `cancelled`, `received` |
| `sort_by` | `created_at`, `total_price` |
| `sort_order` | `asc`, `desc` |
| `date_from` / `date_to` | ISO 8601 datetime |

---

## 7. API — менеджер точки

> Роль `outlet_manager`. Имеет доступ только к своей точке (привязка через JWT)

Менеджер имеет те же права по работе с заказами что и владелец, но только для точки к которой он привязан:

```http
GET  /api/v1/outlet/orders              // заказы своей точки (те же фильтры)
POST /api/v1/outlet/orders/{id}/assemble
POST /api/v1/outlet/orders/{id}/ready
POST /api/v1/outlet/orders/{id}/cancel
```

---

## 8. API — курьер

> Роль `courier`

### Профиль

```http
GET   /api/v1/couriers/me               // мой профиль курьера
PATCH /api/v1/couriers/me               // обновить профиль (тип передвижения, радиус)
POST  /api/v1/couriers/me/location      // обновить геопозицию (вызывать регулярно)
```

```json
// PATCH /couriers/me
{
  "type_movement": "car",        // walk | scooter | car (опционально)
  "radius_km": 10,               // радиус зоны в км (по умолчанию 5)
  "zone_latitude": 55.751244,    // центр зоны (опционально)
  "zone_longitude": 37.618423    // центр зоны (опционально)
}
```

```json
// POST /couriers/me/location
{
  "latitude": 55.751244,
  "longitude": 37.618423
}
```

> Курьер задаёт `radius_km` и опционально центр зоны (`zone_latitude` / `zone_longitude`). Если центр зоны не задан — используется текущая GPS-позиция курьера. Заказ считается доступным, если адрес клиента попадает в круг радиуса `radius_km` от центра зоны.

### Смены

```http
POST /api/v1/shifts/start              // начать смену
POST /api/v1/shifts/end                // завершить смену
GET  /api/v1/shifts/me/current         // текущая активная смена
GET  /api/v1/shifts/me/history         // история смен
```

### Заказы

Система автоматически предлагает заказы курьеру через WebSocket (`courier.order_offer`). При получении оффера у курьера есть **30 секунд** на ответ. Если курьер не ответил — оффер переходит следующему ближайшему курьеру.

```http
GET  /api/v1/courier/orders/available         // заказы в зоне курьера (резерв / ручной просмотр)
GET  /api/v1/courier/orders/active            // мой активный заказ

POST /api/v1/courier/orders/{id}/accept       // принять предложенный заказ (new → assigned)
POST /api/v1/courier/orders/{id}/reject       // отказаться от оффера (204 No Content)
POST /api/v1/courier/orders/{id}/pickup       // забрал у ресторана (ready_for_pickup → in_delivery)
POST /api/v1/courier/orders/{id}/deliver      // доставил (in_delivery → delivered)
```

> `accept` и `reject` работают только пока оффер активен (ключ `offer:{order_id}` есть в Redis). Если время истекло — вернётся `400 Этот заказ не предложен вам или время оффера истекло`.

---

## 9. API — публичное (без авторизации)

```http
GET /api/v1/companies                          // список компаний
GET /api/v1/companies/{company_id}/menu        // меню компании
GET /api/v1/outlets/{outlet_id}/menu           // меню точки
GET /api/v1/companies/{company_id}/outlets     // точки компании
GET /api/v1/reviews?company_id=1               // отзывы компании
GET /api/v1/promo-banners                      // промо-баннеры
GET /api/v1/auth/roles                         // список ролей для регистрации
```

---

## 10. WebSocket — реальное время

### Подключение

```
ws://localhost/ws?token=<access_token>
```

Токен передаётся как query-параметр (стандартный WebSocket API браузера не поддерживает кастомные заголовки).

**Пример на JavaScript:**
```javascript
const token = localStorage.getItem('access_token');
const ws = new WebSocket(`ws://localhost/ws?token=${token}`);

ws.onopen = () => {
  console.log('Подключено к realtime');
};

ws.onmessage = (event) => {
  const data = JSON.parse(event.data);
  console.log('Событие:', data.topic, data.payload);
};

ws.onclose = () => {
  console.log('Соединение закрыто, переподключаемся...');
  // реализуйте логику переподключения с задержкой
};
```

### Формат входящих сообщений

Все события приходят в одном формате:
```json
{
  "topic": "order.status_updated",
  "payload": { ... }
}
```

### События по ролям

#### `customer` — покупатель получает:

**`order.status_updated`** — статус заказа изменился:
```json
{
  "topic": "order.status_updated",
  "payload": {
    "order_id": 42,
    "status": "assembling",
    "customer_id": 1,
    "outlet_id": 3,
    "courier_id": null
  }
}
```

**`courier.assigned`** — курьер назначен на заказ:
```json
{
  "topic": "courier.assigned",
  "payload": {
    "order_id": 42,
    "courier_id": 7,
    "customer_id": 1,
    "outlet_id": 3
  }
}
```

**`courier.location_updated`** — геопозиция курьера обновилась:
```json
{
  "topic": "courier.location_updated",
  "payload": {
    "courier_id": 7,
    "latitude": 55.751244,
    "longitude": 37.618423
  }
}
```

#### `courier` — курьер получает:

**`courier.order_offer`** — система предлагает заказ (push):
```json
{
  "topic": "courier.order_offer",
  "payload": {
    "order_id": 42,
    "courier_id": 7,
    "courier_user_id": 12,
    "expires_in": 30
  }
}
```

> После получения оффера вызовите `POST /courier/orders/{id}/accept` или `POST /courier/orders/{id}/reject` в течение `expires_in` секунд.

**`order.status_updated`** — изменился статус заказа, который ведёт курьер.

#### `owner` / `outlet_manager` — точка получает:

**`order.created`** — новый заказ поступил:
```json
{
  "topic": "order.created",
  "payload": {
    "order_id": 42,
    "outlet_id": 3,
    "customer_id": 1,
    "company_id": 1,
    "delivery_type": "delivery",
    "items": [
      { "catalog_item_id": 5, "quantity": 2 }
    ]
  }
}
```

**`order.status_updated`** — статус заказа изменился (курьер забрал, доставил и т.д.)

**`courier.assigned`** — курьер назначен на заказ из вашей точки

### Переподключение

Соединение держится через ping/pong (сервер пингует каждые 54 секунды). Реализуйте автоматическое переподключение при закрытии:

```javascript
function connect() {
  const ws = new WebSocket(`ws://localhost/ws?token=${getToken()}`);

  ws.onclose = () => {
    setTimeout(connect, 3000); // переподключаемся через 3 сек
  };

  ws.onerror = () => ws.close();

  return ws;
}
```

> **Важно:** При истечении access-токена соединение закрывается с кодом `1008`. Обновите токен через `/api/v1/auth/refresh` и подключитесь заново.

---

## 11. Swagger-документация

Интерактивная документация со всеми схемами запросов и ответов:

| Сервис | URL |
|--------|-----|
| Business Service | http://localhost/business/docs |
| Delivery Service | http://localhost/delivery/docs |

Health-эндпоинты:

| Сервис | URL |
|--------|-----|
| Business Service | http://localhost/health |
| Delivery Service | http://localhost/delivery/health |
| Realtime Service | http://localhost/realtime/health |
