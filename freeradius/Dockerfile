FROM freeradius/freeradius-server:3.2.11

# The server stays root, because the private key it is given is readable by root alone, and logs who was
# let in or turned away. Of the sites it comes with, none is kept: the two here are all it serves.
RUN sed -i -E -e '/^\s*(user|group) = freerad$/d' -e 's/^(\s*auth) = no$/\1 = yes/' /etc/freeradius/radiusd.conf \
  && rm /etc/freeradius/sites-enabled/* /etc/freeradius/mods-enabled/eap

COPY clients.conf /etc/freeradius/clients.conf
COPY mods-enabled/ /etc/freeradius/mods-enabled/
COPY sites-enabled/ /etc/freeradius/sites-enabled/
COPY entrypoint.sh /entrypoint.sh

ENV GUEST_RADIUS_URL=http://guest-radius:8080

EXPOSE 1812/udp 1813/udp

ENTRYPOINT ["/entrypoint.sh"]
