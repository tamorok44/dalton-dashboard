#include <assert.h>
#include <ifaddrs.h>
#include <net/if.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/prctl.h>
#include <sys/socket.h>
#include <sys/statvfs.h>
#include <sys/un.h>
#include <unistd.h>

int main(void) {
  struct ifaddrs *devices;
  assert(getifaddrs(&devices) == 0);
  for (struct ifaddrs *device = devices; device; device = device->ifa_next) {
    assert(strcmp(device->ifa_name, "lo") == 0);
  }
  freeifaddrs(devices);
  assert(geteuid() != 0);
  assert(prctl(PR_GET_NO_NEW_PRIVS, 0, 0, 0, 0) == 1);
  struct statvfs root;
  assert(statvfs("/", &root) == 0 && (root.f_flag & ST_RDONLY));
  const char *vars[] = {"KV_REST_API_TOKEN", "UPSTASH_REDIS_REST_TOKEN", "DALTON_PRIVATE_ARCHIVE_TOKEN", "BLOB_READ_WRITE_TOKEN", "GITHUB_TOKEN", "VERCEL_TOKEN"};
  for (int i = 0; i < (int)(sizeof(vars)/sizeof(vars[0])); i++) assert(getenv(vars[i]) == NULL);
  int fd = socket(AF_UNIX, SOCK_STREAM, 0);
  assert(fd >= 0);
  struct sockaddr_un local = { .sun_family = AF_UNIX, .sun_path = "/tmp/dalton-proof.sock" };
  assert(bind(fd, (struct sockaddr *)&local, sizeof(local)) == 0);
  assert(unlink(local.sun_path) == 0);
  close(fd);
  puts("loopback-only; no-new-privileges; nonroot; readonly root; writable UNIX socket scratch; no named secret variables");
}
