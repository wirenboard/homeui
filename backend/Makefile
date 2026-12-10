.PHONY: install configs

PREFIX = /usr

BOARDS := wb6 wb7 wb74 wb8 wb85

all:
	cd webui-configs; \
	for wb in $(BOARDS); do \
	  minify $$wb.svg > $$wb.min.svg; \
	  j2 config.$$wb.json.jinja > config.$$wb.json; \
	done

install:
	install -dm0755 $(DESTDIR)$(PREFIX)/share/wb-mqtt-homeui/custom-menu
	install -dm0755 $(DESTDIR)$(PREFIX)/share/wb-mqtt-homeui/gates.d
	install -dm0755 $(DESTDIR)$(PREFIX)/share/wb-mqtt-homeui/nginx/includes
	install -dm0755 $(DESTDIR)/etc/wb-homeui/custom-menu
	install -dm0755 $(DESTDIR)/etc/wb-homeui/gates.d
	install -dm0755 $(DESTDIR)/var/lib/wb-homeui/custom-menu
	install -dm0755 $(DESTDIR)/var/lib/wb-homeui/nginx-gates
	install -Dm0644 webui-configs/*.json -t $(DESTDIR)$(PREFIX)/share/wb-mqtt-homeui
	install -Dm0644 21wb-homeui-backend -t $(DESTDIR)/etc/wb-configs.d
	install -Dm0644 completions/*.bash -t $(DESTDIR)$(PREFIX)/share/bash-completion/completions
	install -Dm0644 completions/*.fish -t $(DESTDIR)$(PREFIX)/share/fish/completions
	install -Dm0644 completions/_* -t $(DESTDIR)$(PREFIX)/share/zsh/vendor-completions
	rsync -a --exclude='*.in' configs/ $(DESTDIR)/
	node ../frontend/scripts/generate-nginx-csp-hashes.mjs \
		configs/usr/share/wb-mqtt-homeui/nginx/default.conf.in \
		$(DESTDIR)$(PREFIX)/share/wb-mqtt-homeui/nginx/default.conf
