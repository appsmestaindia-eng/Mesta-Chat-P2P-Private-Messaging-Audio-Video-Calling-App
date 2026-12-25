"""Applies new files in supabase/migrations through the Supabase Management API.

Needs only SUPABASE_ACCESS_TOKEN: no database password, and no IPv6. Each file
runs in one transaction together with its history row, so a failure leaves
nothing half done.
"""
import json, os, pathlib, subprocess, sys, urllib.error, urllib.request

REF, TOKEN = os.environ["SUPABASE_PROJECT_REF"], os.environ["SUPABASE_ACCESS_TOKEN"]


def query(sql):
    request = urllib.request.Request(
        f"https://api.supabase.com/v1/projects/{REF}/database/query",
        data=json.dumps({"query": sql}).encode(),
        headers={
            "Authorization": f"Bearer {TOKEN}",
            "Content-Type": "application/json",
            "User-Agent": "mesta-deploy",
        },
    )
    try:
        with urllib.request.urlopen(request, timeout=300) as response:
            return json.load(response)
    except urllib.error.HTTPError as error:
        sys.exit(f"::error::HTTP {error.code}: {error.read().decode()[:1500]}")


query("""create schema if not exists supabase_migrations;
create table if not exists supabase_migrations.schema_migrations
  (version text primary key, statements text[], name text);""")
done = {row["version"] for row in query("select version from supabase_migrations.schema_migrations")}
files = sorted(pathlib.Path("supabase/migrations").glob("*.sql"))
unknown = done - {f.name.split("_")[0] for f in files}
if unknown:
    sys.exit(f"::error::The database has migrations this repository does not: {sorted(unknown)}")
for file in files:
    version, name = file.stem.split("_", 1)
    if version in done:
        continue
    print("applying", file.name, flush=True)
    query(
        "begin;\n" + file.read_text()
        + f"\ninsert into supabase_migrations.schema_migrations(version, name) values ('{version}', '{name}');\ncommit;"
    )
    print("applied", file.name)

# Web push needs its own key pair. Made once here; the private half goes
# straight into the database and is never printed.
if not query("select 1 as x from public.platform_settings where key = 'vapid_private_key'"):
    pair = json.loads(subprocess.check_output(
        ["npx", "--yes", "web-push@3.6.7", "generate-vapid-keys", "--json"]))
    query(
        "insert into public.platform_settings(key, value, description) values "
        f"('vapid_public_key', to_jsonb('{pair['publicKey']}'::text), 'Web push public key'),"
        f"('vapid_private_key', to_jsonb('{pair['privateKey']}'::text), 'Web push private key'),"
        "('vapid_subject', to_jsonb('mailto:apps.mestaindia@gmail.com'::text), 'Web push contact')"
        " on conflict (key) do nothing"
    )
    print("web push keys created")
