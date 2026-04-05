# Business Service

Сервис управления бизнес-сущностями платформы Migom (агрегатор доставки еды).

## Зона ответственности

- Регистрация и аутентификация пользователей (JWT)
- Управление компаниями и каталогом товаров, фото в MinIO
- Торговые точки компаний, расписание работы, наличие товаров
- Отзывы покупателей, скидки, промокоды, промо-баннеры
- Уведомления пользователей

## Стек

- **FastAPI** + **SQLAlchemy async** (asyncpg)
- **PostgreSQL 17** с поддержкой PostGIS
- **Redis** — кэш меню и списка компаний (TTL 5 мин)
- **MinIO** — хранение фото позиций меню и аватаров пользователей

## Архитектура

Модульная структура: каждый модуль содержит `router`, `service`, `repository`, `schemas`, `exceptions`.

```
app/
├── modules/
│   ├── auth/          # Регистрация, login, logout, refresh токена
│   ├── users/         # Профиль, аватар, смена пароля, блокировка
│   ├── companies/     # CRUD компаний, блокировка
│   ├── catalog/       # Глобальные категории и позиции меню, фото
│   ├── outlets/       # Торговые точки, наличие товаров, менеджеры
│   ├── reviews/       # Отзывы покупателей
│   ├── discounts/     # Скидки и промокоды
│   ├── promo/         # Промо-баннеры
│   └── notifications/ # Уведомления пользователей
├── core/              # JWT, зависимости, кэш, хранилище
└── db/                # Сессия, базовая модель
```

## Запуск

Сервис запускается через Docker Compose из папки `infra/`:

```bash
docker compose up -d
```

Swagger UI: [http://localhost/business/docs](http://localhost/business/docs)

## Миграции

```bash
docker exec migom_business_service alembic upgrade head
```

## Роли

| Роль | Описание |
|---|---|
| `customer` | Покупатель — заказы, корзина, адреса, способы оплаты |
| `owner` | Владелец компании — управляет своими компаниями и меню |
| `courier` | Курьер — управляется через delivery_service |
| `outlet_manager` | Менеджер торговой точки, добавляется владельцем по email |
| `moderator` | Полный доступ ко всем сущностям, назначается вручную через БД |

---

## Эндпоинты

Все эндпоинты доступны по префиксу `/api/v1`.

### Аутентификация

| Метод | URL | Доступ | Описание |
|---|---|---|---|
| `POST` | `/auth/register` | Публичный | Регистрация. Возвращает access и refresh токены |
| `POST` | `/auth/login` | Публичный | Вход по email и паролю |
| `POST` | `/auth/refresh` | Публичный | Обновление access токена по refresh токену |
| `POST` | `/auth/logout` | Авторизован | Выход из системы |
| `GET` | `/auth/roles` | Публичный | Список ролей для регистрации |

### Пользователи

| Метод | URL | Доступ | Описание |
|---|---|---|---|
| `GET` | `/users/me` | Авторизован | Профиль текущего пользователя |
| `PATCH` | `/users/me` | Авторизован | Обновить имя или телефон |
| `POST` | `/users/me/avatar` | Авторизован | Загрузить аватар (JPEG/PNG/WebP). Старый удаляется из MinIO |
| `POST` | `/users/me/change-password` | Авторизован | Сменить пароль |
| `GET` | `/users` | moderator | Список всех пользователей с пагинацией |
| `GET` | `/users/{user_id}` | moderator | Профиль пользователя по ID |
| `POST` | `/users/{user_id}/block` | moderator | Заблокировать пользователя |
| `POST` | `/users/{user_id}/unblock` | moderator | Разблокировать пользователя |

### Компании

| Метод | URL | Доступ | Описание |
|---|---|---|---|
| `GET` | `/companies?search=` | Публичный | Список компаний с пагинацией и поиском по названию |
| `POST` | `/companies` | owner | Создать компанию |
| `GET` | `/companies/my` | owner | Список компаний текущего владельца |
| `GET` | `/companies/{id}` | Публичный | Получить компанию по ID |
| `PATCH` | `/companies/{id}` | Владелец / moderator | Обновить данные компании |
| `DELETE` | `/companies/{id}` | Владелец / moderator | Удалить компанию |
| `POST` | `/companies/{id}/block` | moderator | Заблокировать компанию |
| `POST` | `/companies/{id}/unblock` | moderator | Разблокировать компанию |

### Каталог — Категории

| Метод | URL | Доступ | Описание |
|---|---|---|---|
| `GET` | `/categories?search=` | Публичный | Активные глобальные категории с поиском по названию |
| `GET` | `/categories/all?search=` | moderator | Все категории включая неактивные |
| `POST` | `/categories` | moderator | Создать глобальную категорию |
| `PATCH` | `/categories/{id}` | moderator | Обновить категорию |
| `DELETE` | `/categories/{id}` | moderator | Удалить категорию |

### Каталог — Меню и позиции

| Метод | URL | Доступ | Описание |
|---|---|---|---|
| `GET` | `/companies/{id}/menu` | Публичный | Полное меню компании по категориям. Кэш 5 мин |
| `POST` | `/companies/{id}/items` | Владелец | Создать позицию меню (`category_id` из `/categories`) |
| `PATCH` | `/companies/{id}/items/{item_id}` | Владелец | Обновить позицию меню |
| `DELETE` | `/companies/{id}/items/{item_id}` | Владелец | Удалить позицию меню. Фото удаляется из MinIO |
| `POST` | `/companies/{id}/items/{item_id}/photo` | Владелец | Загрузить фото (JPEG/PNG/WebP) |

### Торговые точки

| Метод | URL | Доступ | Описание |
|---|---|---|---|
| `GET` | `/companies/{id}/outlets` | Публичный | Список точек компании |
| `POST` | `/companies/{id}/outlets` | Владелец | Создать торговую точку |
| `GET` | `/outlets/{id}` | Публичный | Получить точку по ID |
| `PATCH` | `/outlets/{id}` | Владелец / moderator | Обновить данные точки |
| `DELETE` | `/outlets/{id}` | Владелец / moderator | Удалить точку |
| `GET` | `/outlets/{id}/menu` | Публичный | Меню точки с учётом наличия товаров |
| `GET` | `/outlets/{id}/items/availability` | Владелец / moderator | Все товары с остатками и доступностью |
| `PATCH` | `/outlets/{id}/items/{item_id}/availability` | Владелец / moderator | Установить доступность и остаток товара |

### Менеджеры торговых точек

| Метод | URL | Доступ | Описание |
|---|---|---|---|
| `GET` | `/outlets/{id}/managers` | Владелец / moderator | Список менеджеров точки |
| `POST` | `/outlets/{id}/managers` | Владелец / moderator | Добавить менеджера по email (роль `outlet_manager`) |
| `DELETE` | `/outlets/{id}/managers/{user_id}` | Владелец / moderator | Удалить менеджера |

### Отзывы

| Метод | URL | Доступ | Описание |
|---|---|---|---|
| `GET` | `/reviews` | Публичный | Список отзывов с пагинацией |
| `GET` | `/reviews/{id}` | Публичный | Получить отзыв по ID |
| `POST` | `/reviews` | customer | Создать отзыв. Один отзыв на один `order_id` |
| `DELETE` | `/reviews/{id}` | Автор / moderator | Удалить отзыв |

### Скидки

| Метод | URL | Доступ | Описание |
|---|---|---|---|
| `GET` | `/discounts` | Публичный | Список активных скидок. Кэш 5 мин |
| `GET` | `/discounts/{id}` | Публичный | Получить скидку по ID |
| `POST` | `/discounts` | moderator | Создать скидку |
| `PATCH` | `/discounts/{id}` | moderator | Обновить скидку |
| `DELETE` | `/discounts/{id}` | moderator | Удалить скидку |

### Промокоды

| Метод | URL | Доступ | Описание |
|---|---|---|---|
| `GET` | `/promo-codes/{code}` | Публичный | Проверить промокод по коду |
| `POST` | `/promo-codes` | moderator | Создать промокод |
| `DELETE` | `/promo-codes/{id}` | moderator | Удалить промокод |

### Промо-баннеры

| Метод | URL | Доступ | Описание |
|---|---|---|---|
| `GET` | `/promo-banners` | Публичный | Активные баннеры отсортированные по `sort_order`. Кэш 5 мин |
| `POST` | `/promo-banners` | moderator | Создать баннер |
| `PATCH` | `/promo-banners/{id}` | moderator | Обновить баннер |
| `DELETE` | `/promo-banners/{id}` | moderator | Удалить баннер |

### Уведомления

| Метод | URL | Доступ | Описание |
|---|---|---|---|
| `GET` | `/notifications` | Авторизован | Список уведомлений текущего пользователя |
| `POST` | `/notifications/read-all` | Авторизован | Отметить все уведомления прочитанными |
| `POST` | `/notifications/{id}/read` | Авторизован | Отметить одно уведомление прочитанным |
