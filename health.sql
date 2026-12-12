--
-- PostgreSQL database dump
--


-- Dumped from database version 16.15 (Homebrew)
-- Dumped by pg_dump version 18.4

-- Started on 2026-12-11 16:36:18 IST

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- TOC entry 864 (class 1247 OID 26273)
-- Name: ServiceUserStatus; Type: TYPE; Schema: public; Owner: mac
--

CREATE TYPE public."ServiceUserStatus" AS ENUM (
    'ACTIVE',
    'INACTIVE',
    'ARCHIVED'
);


ALTER TYPE public."ServiceUserStatus" OWNER TO mac;

SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- TOC entry 215 (class 1259 OID 25760)
-- Name: _prisma_migrations; Type: TABLE; Schema: public; Owner: mac
--

CREATE TABLE public._prisma_migrations (
    id character varying(36) NOT NULL,
    checksum character varying(64) NOT NULL,
    finished_at timestamp with time zone,
    migration_name character varying(255) NOT NULL,
    logs text,
    rolled_back_at timestamp with time zone,
    started_at timestamp with time zone DEFAULT now() NOT NULL,
    applied_steps_count integer DEFAULT 0 NOT NULL
);


ALTER TABLE public._prisma_migrations OWNER TO mac;

--
-- TOC entry 217 (class 1259 OID 25778)
-- Name: permissions; Type: TABLE; Schema: public; Owner: mac
--

CREATE TABLE public.permissions (
    id text NOT NULL,
    key text NOT NULL,
    module text NOT NULL,
    description text,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


ALTER TABLE public.permissions OWNER TO mac;

--
-- TOC entry 220 (class 1259 OID 25803)
-- Name: refresh_tokens; Type: TABLE; Schema: public; Owner: mac
--

CREATE TABLE public.refresh_tokens (
    id text NOT NULL,
    "tokenHash" text NOT NULL,
    "familyId" text NOT NULL,
    "userId" text NOT NULL,
    "expiresAt" timestamp(3) without time zone NOT NULL,
    "revokedAt" timestamp(3) without time zone,
    "replacedByTokenHash" text,
    "userAgent" text,
    "ipAddress" text,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public.refresh_tokens OWNER TO mac;

--
-- TOC entry 218 (class 1259 OID 25786)
-- Name: role_permissions; Type: TABLE; Schema: public; Owner: mac
--

CREATE TABLE public.role_permissions (
    "roleId" text NOT NULL,
    "permissionId" text NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public.role_permissions OWNER TO mac;

--
-- TOC entry 216 (class 1259 OID 25769)
-- Name: roles; Type: TABLE; Schema: public; Owner: mac
--

CREATE TABLE public.roles (
    id text NOT NULL,
    name text NOT NULL,
    description text,
    "isSystem" boolean DEFAULT false NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


ALTER TABLE public.roles OWNER TO mac;

--
-- TOC entry 221 (class 1259 OID 26279)
-- Name: service_users; Type: TABLE; Schema: public; Owner: mac
--

CREATE TABLE public.service_users (
    id text NOT NULL,
    "referenceCode" text NOT NULL,
    "firstName" text NOT NULL,
    "lastName" text NOT NULL,
    "preferredName" text,
    "dateOfBirth" date NOT NULL,
    gender text,
    phone text,
    email text,
    "addressLine1" text NOT NULL,
    "addressLine2" text,
    city text NOT NULL,
    county text,
    postcode text NOT NULL,
    "emergencyContactName" text NOT NULL,
    "emergencyContactPhone" text NOT NULL,
    "emergencyContactRel" text NOT NULL,
    status public."ServiceUserStatus" DEFAULT 'ACTIVE'::public."ServiceUserStatus" NOT NULL,
    "archivedAt" timestamp(3) without time zone,
    "createdById" text NOT NULL,
    "updatedById" text,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


ALTER TABLE public.service_users OWNER TO mac;

--
-- TOC entry 219 (class 1259 OID 25794)
-- Name: users; Type: TABLE; Schema: public; Owner: mac
--

CREATE TABLE public.users (
    id text NOT NULL,
    email text NOT NULL,
    "passwordHash" text NOT NULL,
    "firstName" text NOT NULL,
    "lastName" text NOT NULL,
    "isActive" boolean DEFAULT true NOT NULL,
    "roleId" text NOT NULL,
    "lastLoginAt" timestamp(3) without time zone,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


ALTER TABLE public.users OWNER TO mac;

--
-- TOC entry 3779 (class 0 OID 25760)
-- Dependencies: 215
-- Data for Name: _prisma_migrations; Type: TABLE DATA; Schema: public; Owner: mac
--

COPY public._prisma_migrations (id, checksum, finished_at, migration_name, logs, rolled_back_at, started_at, applied_steps_count) FROM stdin;
e8ab37ee-816b-44a3-88ae-14da089ef567	f703e1dbf45f2a87a245395e01c6ae16ec5cf03aa93e785a51622da7c146a0b5	2026-12-11 12:42:05.771638+05:30	20261211071205_phase2_auth_rbac	\N	\N	2026-12-11 12:42:05.652873+05:30	1
00903721-2dde-4aef-8a02-7803b48350ac	12a1c937436da0fcc84b682c744cdd62f347feb3313d7787a498242d25735a59	2026-12-11 16:18:48.423914+05:30	20261211104848_phase3_1_service_users	\N	\N	2026-12-11 16:18:48.290861+05:30	1
\.


--
-- TOC entry 3781 (class 0 OID 25778)
-- Dependencies: 217
-- Data for Name: permissions; Type: TABLE DATA; Schema: public; Owner: mac
--

COPY public.permissions (id, key, module, description, "createdAt", "updatedAt") FROM stdin;
2563163c-774b-45cb-ace9-762dc1b0139d	dashboard:view	Management Dashboard	View management dashboard overview	2026-12-11 09:15:58.206	2026-12-11 10:50:18.35
0590f8bc-be76-4c0c-9c95-520c38b297ce	hr:view	HR Management	Access HR Management module	2026-12-11 09:15:58.212	2026-12-11 10:50:18.359
00fe5750-124a-4680-9983-c13c1ae1cea4	staff_records:view	Staff Records	Access Staff Records module	2026-12-11 09:15:58.216	2026-12-11 10:50:18.363
cee344e8-45ee-46bc-9d8a-f7f6a3028c33	recruitment:view	Recruitment Management	Access Recruitment Management module	2026-12-11 09:15:58.219	2026-12-11 10:50:18.367
c14c87dd-3db7-4578-80cf-d40bdaf4b164	training:view	Training & Development	Access Training & Development module	2026-12-11 09:15:58.222	2026-12-11 10:50:18.371
23203326-bfb3-4145-a680-35c79bf2a849	compliance:view	Compliance Management	Access Compliance Management module	2026-12-11 09:15:58.225	2026-12-11 10:50:18.375
2d970dd0-345c-4ffa-91d1-8b889c248fb5	policies:view	Policies & Procedures	Access Policies & Procedures module	2026-12-11 09:15:58.228	2026-12-11 10:50:18.379
f5599a05-256f-4993-80c9-d8c64e061cce	audits:view	Audits & Inspections	Access Audits & Inspections module	2026-12-11 09:15:58.232	2026-12-11 10:50:18.382
fc7b9198-3ea9-446d-af48-e4e4e02105a7	care_plans:view	Care Plans	Access Care Plans module	2026-12-11 09:15:58.24	2026-12-11 10:50:18.387
0c689291-3cf6-4f58-ae5b-987ac5052131	service_users:view	Service Users	View service user directory and profiles	2026-12-11 10:50:18.391	2026-12-11 10:50:18.391
1667219e-7880-4fde-9445-68dbdf163118	service_users:create	Service Users	Create new service user records	2026-12-11 10:50:18.395	2026-12-11 10:50:18.395
415115f7-1802-4281-aef7-2044e455f504	service_users:edit	Service Users	Edit service user details	2026-12-11 10:50:18.399	2026-12-11 10:50:18.399
0ce8e7de-6377-4cca-9bd7-39a1091b639d	service_users:archive	Service Users	Archive or update service user status	2026-12-11 10:50:18.402	2026-12-11 10:50:18.402
b501c8ee-de1c-4c26-96c4-33ce1d81e5e2	risk_assessments:view	Risk Assessments	Access Risk Assessments module	2026-12-11 09:15:58.243	2026-12-11 10:50:18.406
0a3a6da0-1578-4b91-b2a7-fb5e3428f99f	daily_care_notes:view	Daily Care Notes	Access Daily Care Notes module	2026-12-11 09:15:58.246	2026-12-11 10:50:18.409
686814e1-31ae-43ad-a8f2-0030398759fc	medication_records:view	Medication Records (MAR)	Access Medication Records (MAR) module	2026-12-11 09:15:58.249	2026-12-11 10:50:18.413
23125e76-0ea0-4e43-95cb-15552f4f36c1	action_plans:view	Action Plans	Access Action Plans module	2026-12-11 09:15:58.252	2026-12-11 10:50:18.416
5d670f39-0736-4565-a902-d6c7136fd137	users:manage	System Administration	Create and manage user accounts	2026-12-11 09:15:58.255	2026-12-11 10:50:18.42
4af36266-fe7f-4e9b-92a8-b9649edb5c79	roles:manage	System Administration	Configure roles and permissions	2026-12-11 09:15:58.257	2026-12-11 10:50:18.424
\.


--
-- TOC entry 3784 (class 0 OID 25803)
-- Dependencies: 220
-- Data for Name: refresh_tokens; Type: TABLE DATA; Schema: public; Owner: mac
--

COPY public.refresh_tokens (id, "tokenHash", "familyId", "userId", "expiresAt", "revokedAt", "replacedByTokenHash", "userAgent", "ipAddress", "createdAt") FROM stdin;
b10fa7fe-36e5-4e2d-b664-b4e2f82bb3ee	ee1961f0e95d4059eabf2de1dd43a5ae559a36142bfc0fce901658946887d71c	e97aa428-8cab-456a-b701-0bfa7e3420f1	eec1657d-a6e9-415d-b851-95af23ae2920	2026-12-18 09:17:21.118	2026-12-11 09:17:30.691	\N	Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36	::1	2026-12-11 09:17:21.12
3fa219f7-084f-44ad-ad8a-08732387077e	b99f054eb2d2cae870721d1e6b43da397783abf11b93fcb282705f6f2e7ea5f5	0bea6d79-85b6-4600-84f1-838190c6e763	4c2a5af9-89a9-411d-b12c-8432c7ef4ff3	2026-12-18 09:17:31.869	2026-12-11 09:17:35.416	\N	Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36	::1	2026-12-11 09:17:31.87
494c392f-ae4f-4579-b149-f53d36abc716	a87c0476c042de01c609a340e909054a94cc6814505619c7910d1a9db620c4e1	664663e8-b65e-4425-8cf8-740c713913a4	8d957154-0586-47b5-8a89-6ebb562e8c7e	2026-12-18 09:17:36.578	2026-12-11 09:17:38.982	\N	Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36	::1	2026-12-11 09:17:36.58
97a02bf8-cb51-4f62-8e17-419a1632a0e2	7e1fc107553592bf5828ff347831fd4ad144adf5b2e3865850713175b67e8d15	6e86a6b6-a2a2-478b-942b-bc5a90437496	63dc0178-c0ef-4ef2-bab9-d45edb1b267e	2026-12-18 09:21:31.526	2026-12-11 10:04:45.389	69b4986a97567d564b80e128fe1e9a5a0005aa9cc1f343850a456440f0cb53ee	Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36	::1	2026-12-11 09:21:31.528
f2cb8786-b01b-4c2c-a7fb-b967ed01ffce	ca97857a9ce749bc2501700a871222b5e31eade2a4cd242bc96e4a9efcb02bab	8e1df8f3-5cb9-414a-83b4-a3862e2d9fb5	63dc0178-c0ef-4ef2-bab9-d45edb1b267e	2026-12-18 09:17:14.891	2026-12-11 09:17:20.074	\N	Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36	::1	2026-12-11 09:17:14.9
f218f32e-f9c0-4f43-bcc1-7770a2bee149	6a64c427281f9a482e5a4a153aa0df4c76de3d37eef25623aa5c79055b33742b	d8893ca5-dc63-4838-979d-9c28734f04f8	54692a0f-e97b-4e9c-b858-0a2aeeb40145	2026-12-18 10:51:36.822	\N	\N	node	127.0.0.1	2026-12-11 10:51:36.829
8fa1f5ed-eaa5-48c1-aa94-75d530b9565f	7b56310f32eacc180567bc609e0fabeb131e611d82ac5af662be491ab8dd50f7	b9273a69-b599-475d-9fc7-21b7a6bb5178	4c2a5af9-89a9-411d-b12c-8432c7ef4ff3	2026-12-18 10:51:36.991	\N	\N	node	127.0.0.1	2026-12-11 10:51:36.998
7e2b905f-9c33-4457-ab5b-6f94ac1ad176	2d5804e15c73f07b190d5f30f5cdd7b50fedff41a02a03f67c637592088e86f4	5a467aca-f10a-4d35-8d8a-16ecd7151ca1	8d957154-0586-47b5-8a89-6ebb562e8c7e	2026-12-18 10:51:37.063	\N	\N	node	127.0.0.1	2026-12-11 10:51:37.075
4e988002-98c9-4e45-ba6d-59da29691c8c	639b7a8308cc6810526a1556262e5ad8f966f566637452ae4a16eca9c168d46b	ac968831-e873-4a6c-802a-0ec037652814	63dc0178-c0ef-4ef2-bab9-d45edb1b267e	2026-12-18 10:51:37.113	\N	\N	node	127.0.0.1	2026-12-11 10:51:37.115
b6588db3-881c-46ba-9236-b1657890f0a4	f5ca5d631dd9a63af43d1fb1591544e1c81472d367214b65634a90f4ae72a058	6e86a6b6-a2a2-478b-942b-bc5a90437496	63dc0178-c0ef-4ef2-bab9-d45edb1b267e	2026-12-18 10:04:45.382	2026-12-11 10:52:58.854	\N	Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36	::1	2026-12-11 10:04:45.384
48ee1a3c-f18b-4e95-b906-213b348ff699	69b4986a97567d564b80e128fe1e9a5a0005aa9cc1f343850a456440f0cb53ee	6e86a6b6-a2a2-478b-942b-bc5a90437496	63dc0178-c0ef-4ef2-bab9-d45edb1b267e	2026-12-18 10:04:45.389	2026-12-11 10:52:58.854	\N	Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36	::1	2026-12-11 10:04:45.391
c8902ef6-8ea8-401b-8744-55fdd43c983c	cb8ca2c3653735d5165a3bf9076885bc9f72b6846adc0691781daf1b447b9d2a	1a32a1c7-7cc9-4d3f-bf7d-69d1b86d1745	63dc0178-c0ef-4ef2-bab9-d45edb1b267e	2026-12-18 10:53:00.416	\N	\N	Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36	::1	2026-12-11 10:53:00.421
\.


--
-- TOC entry 3782 (class 0 OID 25786)
-- Dependencies: 218
-- Data for Name: role_permissions; Type: TABLE DATA; Schema: public; Owner: mac
--

COPY public.role_permissions ("roleId", "permissionId", "createdAt") FROM stdin;
2ea5578c-21c9-4228-bd4d-5dba1646e634	2563163c-774b-45cb-ace9-762dc1b0139d	2026-12-11 09:15:58.267
2ea5578c-21c9-4228-bd4d-5dba1646e634	0590f8bc-be76-4c0c-9c95-520c38b297ce	2026-12-11 09:15:58.272
2ea5578c-21c9-4228-bd4d-5dba1646e634	00fe5750-124a-4680-9983-c13c1ae1cea4	2026-12-11 09:15:58.276
2ea5578c-21c9-4228-bd4d-5dba1646e634	cee344e8-45ee-46bc-9d8a-f7f6a3028c33	2026-12-11 09:15:58.28
2ea5578c-21c9-4228-bd4d-5dba1646e634	c14c87dd-3db7-4578-80cf-d40bdaf4b164	2026-12-11 09:15:58.284
2ea5578c-21c9-4228-bd4d-5dba1646e634	23203326-bfb3-4145-a680-35c79bf2a849	2026-12-11 09:15:58.288
2ea5578c-21c9-4228-bd4d-5dba1646e634	2d970dd0-345c-4ffa-91d1-8b889c248fb5	2026-12-11 09:15:58.292
2ea5578c-21c9-4228-bd4d-5dba1646e634	f5599a05-256f-4993-80c9-d8c64e061cce	2026-12-11 09:15:58.295
2ea5578c-21c9-4228-bd4d-5dba1646e634	fc7b9198-3ea9-446d-af48-e4e4e02105a7	2026-12-11 09:15:58.299
2ea5578c-21c9-4228-bd4d-5dba1646e634	b501c8ee-de1c-4c26-96c4-33ce1d81e5e2	2026-12-11 09:15:58.303
2ea5578c-21c9-4228-bd4d-5dba1646e634	0a3a6da0-1578-4b91-b2a7-fb5e3428f99f	2026-12-11 09:15:58.306
2ea5578c-21c9-4228-bd4d-5dba1646e634	686814e1-31ae-43ad-a8f2-0030398759fc	2026-12-11 09:15:58.309
2ea5578c-21c9-4228-bd4d-5dba1646e634	23125e76-0ea0-4e43-95cb-15552f4f36c1	2026-12-11 09:15:58.313
2ea5578c-21c9-4228-bd4d-5dba1646e634	5d670f39-0736-4565-a902-d6c7136fd137	2026-12-11 09:15:58.317
2ea5578c-21c9-4228-bd4d-5dba1646e634	4af36266-fe7f-4e9b-92a8-b9649edb5c79	2026-12-11 09:15:58.321
17ceec24-1c82-4585-bde9-476a95215348	2563163c-774b-45cb-ace9-762dc1b0139d	2026-12-11 09:15:58.328
17ceec24-1c82-4585-bde9-476a95215348	0590f8bc-be76-4c0c-9c95-520c38b297ce	2026-12-11 09:15:58.332
17ceec24-1c82-4585-bde9-476a95215348	00fe5750-124a-4680-9983-c13c1ae1cea4	2026-12-11 09:15:58.336
17ceec24-1c82-4585-bde9-476a95215348	cee344e8-45ee-46bc-9d8a-f7f6a3028c33	2026-12-11 09:15:58.341
17ceec24-1c82-4585-bde9-476a95215348	c14c87dd-3db7-4578-80cf-d40bdaf4b164	2026-12-11 09:15:58.345
17ceec24-1c82-4585-bde9-476a95215348	23203326-bfb3-4145-a680-35c79bf2a849	2026-12-11 09:15:58.349
17ceec24-1c82-4585-bde9-476a95215348	2d970dd0-345c-4ffa-91d1-8b889c248fb5	2026-12-11 09:15:58.352
17ceec24-1c82-4585-bde9-476a95215348	f5599a05-256f-4993-80c9-d8c64e061cce	2026-12-11 09:15:58.355
17ceec24-1c82-4585-bde9-476a95215348	fc7b9198-3ea9-446d-af48-e4e4e02105a7	2026-12-11 09:15:58.359
17ceec24-1c82-4585-bde9-476a95215348	b501c8ee-de1c-4c26-96c4-33ce1d81e5e2	2026-12-11 09:15:58.362
17ceec24-1c82-4585-bde9-476a95215348	0a3a6da0-1578-4b91-b2a7-fb5e3428f99f	2026-12-11 09:15:58.369
17ceec24-1c82-4585-bde9-476a95215348	686814e1-31ae-43ad-a8f2-0030398759fc	2026-12-11 09:15:58.373
17ceec24-1c82-4585-bde9-476a95215348	23125e76-0ea0-4e43-95cb-15552f4f36c1	2026-12-11 09:15:58.377
9138fcf6-5971-47ed-8e0d-0d9566ef8562	2563163c-774b-45cb-ace9-762dc1b0139d	2026-12-11 09:15:58.386
9138fcf6-5971-47ed-8e0d-0d9566ef8562	fc7b9198-3ea9-446d-af48-e4e4e02105a7	2026-12-11 09:15:58.39
9138fcf6-5971-47ed-8e0d-0d9566ef8562	b501c8ee-de1c-4c26-96c4-33ce1d81e5e2	2026-12-11 09:15:58.393
9138fcf6-5971-47ed-8e0d-0d9566ef8562	0a3a6da0-1578-4b91-b2a7-fb5e3428f99f	2026-12-11 09:15:58.396
9138fcf6-5971-47ed-8e0d-0d9566ef8562	686814e1-31ae-43ad-a8f2-0030398759fc	2026-12-11 09:15:58.4
9ba6bb61-3baf-41bc-bcb8-ecbd4974f5da	2563163c-774b-45cb-ace9-762dc1b0139d	2026-12-11 09:15:58.408
9ba6bb61-3baf-41bc-bcb8-ecbd4974f5da	fc7b9198-3ea9-446d-af48-e4e4e02105a7	2026-12-11 09:15:58.411
9ba6bb61-3baf-41bc-bcb8-ecbd4974f5da	0a3a6da0-1578-4b91-b2a7-fb5e3428f99f	2026-12-11 09:15:58.415
2ea5578c-21c9-4228-bd4d-5dba1646e634	0c689291-3cf6-4f58-ae5b-987ac5052131	2026-12-11 10:50:18.462
2ea5578c-21c9-4228-bd4d-5dba1646e634	1667219e-7880-4fde-9445-68dbdf163118	2026-12-11 10:50:18.478
2ea5578c-21c9-4228-bd4d-5dba1646e634	415115f7-1802-4281-aef7-2044e455f504	2026-12-11 10:50:18.484
2ea5578c-21c9-4228-bd4d-5dba1646e634	0ce8e7de-6377-4cca-9bd7-39a1091b639d	2026-12-11 10:50:18.489
17ceec24-1c82-4585-bde9-476a95215348	0c689291-3cf6-4f58-ae5b-987ac5052131	2026-12-11 10:50:18.551
17ceec24-1c82-4585-bde9-476a95215348	1667219e-7880-4fde-9445-68dbdf163118	2026-12-11 10:50:18.556
17ceec24-1c82-4585-bde9-476a95215348	415115f7-1802-4281-aef7-2044e455f504	2026-12-11 10:50:18.56
17ceec24-1c82-4585-bde9-476a95215348	0ce8e7de-6377-4cca-9bd7-39a1091b639d	2026-12-11 10:50:18.565
9138fcf6-5971-47ed-8e0d-0d9566ef8562	0c689291-3cf6-4f58-ae5b-987ac5052131	2026-12-11 10:50:18.595
\.


--
-- TOC entry 3780 (class 0 OID 25769)
-- Dependencies: 216
-- Data for Name: roles; Type: TABLE DATA; Schema: public; Owner: mac
--

COPY public.roles (id, name, description, "isSystem", "createdAt", "updatedAt") FROM stdin;
2ea5578c-21c9-4228-bd4d-5dba1646e634	ADMIN	System administrator with full platform access and user/role configuration	t	2026-12-11 09:15:58.26	2026-12-11 10:50:18.428
17ceec24-1c82-4585-bde9-476a95215348	CARE_MANAGER	Provisional service manager overseeing care, workforce, and compliance	f	2026-12-11 09:15:58.324	2026-12-11 10:50:18.516
9138fcf6-5971-47ed-8e0d-0d9566ef8562	NURSE	Provisional clinical role for service user viewing, care planning, risk assessments, daily notes, and MAR	f	2026-12-11 09:15:58.38	2026-12-11 10:50:18.589
9ba6bb61-3baf-41bc-bcb8-ecbd4974f5da	CARE_WORKER	Provisional care staff role for service users, care plans, and daily notes	f	2026-12-11 09:15:58.404	2026-12-11 10:50:18.606
\.


--
-- TOC entry 3785 (class 0 OID 26279)
-- Dependencies: 221
-- Data for Name: service_users; Type: TABLE DATA; Schema: public; Owner: mac
--

COPY public.service_users (id, "referenceCode", "firstName", "lastName", "preferredName", "dateOfBirth", gender, phone, email, "addressLine1", "addressLine2", city, county, postcode, "emergencyContactName", "emergencyContactPhone", "emergencyContactRel", status, "archivedAt", "createdById", "updatedById", "createdAt", "updatedAt") FROM stdin;
\.


--
-- TOC entry 3783 (class 0 OID 25794)
-- Dependencies: 219
-- Data for Name: users; Type: TABLE DATA; Schema: public; Owner: mac
--

COPY public.users (id, email, "passwordHash", "firstName", "lastName", "isActive", "roleId", "lastLoginAt", "createdAt", "updatedAt") FROM stdin;
eec1657d-a6e9-415d-b851-95af23ae2920	manager.demo@beaumontridge.local	$2b$12$d0aaPXw0d/qgYzhWfucSpeFdJ.gF6oud8Q/pRxuobmEqwf2TZCe5y	Demo	Care Manager	t	17ceec24-1c82-4585-bde9-476a95215348	2026-12-11 09:17:21.128	2026-12-11 09:15:59.873	2026-12-11 10:50:19.888
54692a0f-e97b-4e9c-b858-0a2aeeb40145	admin@beaumontridge.local	$2b$12$zNaqJYidf5LD/sFJ8O4CaO12wFnQtX02wxNGe6RuynUv9tPfVP.mS	System	Administrator	t	2ea5578c-21c9-4228-bd4d-5dba1646e634	2026-12-11 10:51:36.874	2026-12-11 09:15:58.877	2026-12-11 10:51:36.875
4c2a5af9-89a9-411d-b12c-8432c7ef4ff3	nurse.demo@beaumontridge.local	$2b$12$IH10vz5mN0EDoWVVMkIfi.itQZMNvnmNx1UoWiUCA5E8k57CSKJK.	Demo	Nurse	t	9138fcf6-5971-47ed-8e0d-0d9566ef8562	2026-12-11 10:51:37.004	2026-12-11 09:16:00.388	2026-12-11 10:51:37.005
8d957154-0586-47b5-8a89-6ebb562e8c7e	worker.demo@beaumontridge.local	$2b$12$N/OD6EffCLg38n5cKAiSleLbYWBjMHewEAPA1jTOoj/T8.0cEgb9O	Demo	Care Worker	t	9ba6bb61-3baf-41bc-bcb8-ecbd4974f5da	2026-12-11 10:51:37.088	2026-12-11 09:16:00.955	2026-12-11 10:51:37.09
63dc0178-c0ef-4ef2-bab9-d45edb1b267e	admin.demo@beaumontridge.local	$2b$12$812qJ.s2DohKhzfhmI.fEOhDSHC.I4baiqo6.hOb828mEV4d.pNIq	Demo	Admin	t	2ea5578c-21c9-4228-bd4d-5dba1646e634	2026-12-11 10:53:00.424	2026-12-11 09:15:59.352	2026-12-11 10:53:00.425
\.


--
-- TOC entry 3604 (class 2606 OID 25768)
-- Name: _prisma_migrations _prisma_migrations_pkey; Type: CONSTRAINT; Schema: public; Owner: mac
--

ALTER TABLE ONLY public._prisma_migrations
    ADD CONSTRAINT _prisma_migrations_pkey PRIMARY KEY (id);


--
-- TOC entry 3610 (class 2606 OID 25785)
-- Name: permissions permissions_pkey; Type: CONSTRAINT; Schema: public; Owner: mac
--

ALTER TABLE ONLY public.permissions
    ADD CONSTRAINT permissions_pkey PRIMARY KEY (id);


--
-- TOC entry 3621 (class 2606 OID 25810)
-- Name: refresh_tokens refresh_tokens_pkey; Type: CONSTRAINT; Schema: public; Owner: mac
--

ALTER TABLE ONLY public.refresh_tokens
    ADD CONSTRAINT refresh_tokens_pkey PRIMARY KEY (id);


--
-- TOC entry 3613 (class 2606 OID 25793)
-- Name: role_permissions role_permissions_pkey; Type: CONSTRAINT; Schema: public; Owner: mac
--

ALTER TABLE ONLY public.role_permissions
    ADD CONSTRAINT role_permissions_pkey PRIMARY KEY ("roleId", "permissionId");


--
-- TOC entry 3607 (class 2606 OID 25777)
-- Name: roles roles_pkey; Type: CONSTRAINT; Schema: public; Owner: mac
--

ALTER TABLE ONLY public.roles
    ADD CONSTRAINT roles_pkey PRIMARY KEY (id);


--
-- TOC entry 3627 (class 2606 OID 26287)
-- Name: service_users service_users_pkey; Type: CONSTRAINT; Schema: public; Owner: mac
--

ALTER TABLE ONLY public.service_users
    ADD CONSTRAINT service_users_pkey PRIMARY KEY (id);


--
-- TOC entry 3616 (class 2606 OID 25802)
-- Name: users users_pkey; Type: CONSTRAINT; Schema: public; Owner: mac
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_pkey PRIMARY KEY (id);


--
-- TOC entry 3608 (class 1259 OID 25812)
-- Name: permissions_key_key; Type: INDEX; Schema: public; Owner: mac
--

CREATE UNIQUE INDEX permissions_key_key ON public.permissions USING btree (key);


--
-- TOC entry 3618 (class 1259 OID 25819)
-- Name: refresh_tokens_expiresAt_idx; Type: INDEX; Schema: public; Owner: mac
--

CREATE INDEX "refresh_tokens_expiresAt_idx" ON public.refresh_tokens USING btree ("expiresAt");


--
-- TOC entry 3619 (class 1259 OID 25818)
-- Name: refresh_tokens_familyId_idx; Type: INDEX; Schema: public; Owner: mac
--

CREATE INDEX "refresh_tokens_familyId_idx" ON public.refresh_tokens USING btree ("familyId");


--
-- TOC entry 3622 (class 1259 OID 25816)
-- Name: refresh_tokens_tokenHash_key; Type: INDEX; Schema: public; Owner: mac
--

CREATE UNIQUE INDEX "refresh_tokens_tokenHash_key" ON public.refresh_tokens USING btree ("tokenHash");


--
-- TOC entry 3623 (class 1259 OID 25817)
-- Name: refresh_tokens_userId_idx; Type: INDEX; Schema: public; Owner: mac
--

CREATE INDEX "refresh_tokens_userId_idx" ON public.refresh_tokens USING btree ("userId");


--
-- TOC entry 3611 (class 1259 OID 25813)
-- Name: role_permissions_permissionId_idx; Type: INDEX; Schema: public; Owner: mac
--

CREATE INDEX "role_permissions_permissionId_idx" ON public.role_permissions USING btree ("permissionId");


--
-- TOC entry 3605 (class 1259 OID 25811)
-- Name: roles_name_key; Type: INDEX; Schema: public; Owner: mac
--

CREATE UNIQUE INDEX roles_name_key ON public.roles USING btree (name);


--
-- TOC entry 3624 (class 1259 OID 26291)
-- Name: service_users_createdById_idx; Type: INDEX; Schema: public; Owner: mac
--

CREATE INDEX "service_users_createdById_idx" ON public.service_users USING btree ("createdById");


--
-- TOC entry 3625 (class 1259 OID 26290)
-- Name: service_users_lastName_firstName_idx; Type: INDEX; Schema: public; Owner: mac
--

CREATE INDEX "service_users_lastName_firstName_idx" ON public.service_users USING btree ("lastName", "firstName");


--
-- TOC entry 3628 (class 1259 OID 26288)
-- Name: service_users_referenceCode_key; Type: INDEX; Schema: public; Owner: mac
--

CREATE UNIQUE INDEX "service_users_referenceCode_key" ON public.service_users USING btree ("referenceCode");


--
-- TOC entry 3629 (class 1259 OID 26289)
-- Name: service_users_status_idx; Type: INDEX; Schema: public; Owner: mac
--

CREATE INDEX service_users_status_idx ON public.service_users USING btree (status);


--
-- TOC entry 3614 (class 1259 OID 25814)
-- Name: users_email_key; Type: INDEX; Schema: public; Owner: mac
--

CREATE UNIQUE INDEX users_email_key ON public.users USING btree (email);


--
-- TOC entry 3617 (class 1259 OID 25815)
-- Name: users_roleId_idx; Type: INDEX; Schema: public; Owner: mac
--

CREATE INDEX "users_roleId_idx" ON public.users USING btree ("roleId");


--
-- TOC entry 3633 (class 2606 OID 25835)
-- Name: refresh_tokens refresh_tokens_userId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: mac
--

ALTER TABLE ONLY public.refresh_tokens
    ADD CONSTRAINT "refresh_tokens_userId_fkey" FOREIGN KEY ("userId") REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- TOC entry 3630 (class 2606 OID 25825)
-- Name: role_permissions role_permissions_permissionId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: mac
--

ALTER TABLE ONLY public.role_permissions
    ADD CONSTRAINT "role_permissions_permissionId_fkey" FOREIGN KEY ("permissionId") REFERENCES public.permissions(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- TOC entry 3631 (class 2606 OID 25820)
-- Name: role_permissions role_permissions_roleId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: mac
--

ALTER TABLE ONLY public.role_permissions
    ADD CONSTRAINT "role_permissions_roleId_fkey" FOREIGN KEY ("roleId") REFERENCES public.roles(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- TOC entry 3634 (class 2606 OID 26292)
-- Name: service_users service_users_createdById_fkey; Type: FK CONSTRAINT; Schema: public; Owner: mac
--

ALTER TABLE ONLY public.service_users
    ADD CONSTRAINT "service_users_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- TOC entry 3635 (class 2606 OID 26297)
-- Name: service_users service_users_updatedById_fkey; Type: FK CONSTRAINT; Schema: public; Owner: mac
--

ALTER TABLE ONLY public.service_users
    ADD CONSTRAINT "service_users_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- TOC entry 3632 (class 2606 OID 25830)
-- Name: users users_roleId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: mac
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT "users_roleId_fkey" FOREIGN KEY ("roleId") REFERENCES public.roles(id) ON UPDATE CASCADE ON DELETE RESTRICT;


-- Completed on 2026-12-11 16:36:18 IST

--
-- PostgreSQL database dump complete
--


