#!/bin/sh
# FreeRADIUS reads its certificate once, at start. When the file is replaced by a renewed one the server
# is stopped, and the restart policy of the container starts it again with the new certificate.
touch /tmp/started
(while sleep 3600; do [ /certs/certificate.crt -nt /tmp/started ] && kill 1; done) &
exec freeradius -f -l stdout "$@"
